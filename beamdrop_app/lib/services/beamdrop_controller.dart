import 'dart:io';
import 'dart:math';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/models.dart';
import 'lan_direct_service.dart';
import 'nearby_service.dart';

class BeamDropController extends ChangeNotifier {
  late final String _selfId;
  late final String _platform;
  late final NearbyService _nearby;
  late final LanDirectService _lan;

  String _deviceName = Platform.isAndroid ? 'Android Phone' : 'Windows PC';
  bool _autoAccept = false;
  bool _initialized = false;
  String? _pendingDeviceId;
  String? _lastMessage;
  bool _lastMessageIsError = false;
  List<String> _localIps = [];

  DiscoveredDevice? _pairedDevice;
  List<DiscoveredDevice> _nearbyDevices = [];
  List<DiscoveredDevice> _lanDevices = [];
  IncomingPairRequest? _incomingRequest;
  final List<TransferItem> _transfers = [];
  final List<ReceivedFileItem> _receivedFiles = [];

  String get deviceName => _deviceName;
  bool get autoAccept => _autoAccept;
  bool get initialized => _initialized;
  bool get isPaired => _pairedDevice != null;
  DiscoveredDevice? get pairedDevice => _pairedDevice;
  IncomingPairRequest? get incomingRequest => _incomingRequest;
  String? get pendingDeviceId => _pendingDeviceId;
  String? get lastMessage => _lastMessage;
  bool get lastMessageIsError => _lastMessageIsError;
  List<String> get localIps => _localIps;
  int get lanPort => _lan.listeningPort;
  List<TransferItem> get transfers => List.unmodifiable(_transfers);
  List<ReceivedFileItem> get receivedFiles => List.unmodifiable(_receivedFiles);

  List<DiscoveredDevice> get discoveredDevices {
    return [..._nearbyDevices, ..._lanDevices];
  }

  Future<void> init() async {
    _platform = Platform.isAndroid
        ? 'android'
        : (Platform.isWindows ? 'windows' : 'other');
    final prefs = await SharedPreferences.getInstance();
    _selfId = prefs.getString('bd_self_id') ??
        'bd-${DateTime.now().millisecondsSinceEpoch}-${Random().nextInt(9999)}';
    await prefs.setString('bd_self_id', _selfId);

    _deviceName = prefs.getString('bd_device_name') ??
        (Platform.isAndroid ? 'Android Phone' : 'Windows PC');
    _autoAccept = prefs.getBool('bd_auto_accept') ?? false;

    _nearby = NearbyService(
      onDevicesChanged: (list) {
        _nearbyDevices = list;
        notifyListeners();
      },
      onPairRequest: _handleIncomingRequest,
      onConnected: (partner) {
        _pendingDeviceId = null;
        _pairedDevice = partner;
        _setMessage('Paired with ${partner.name} (Offline BT/Wi-Fi Direct)');
        notifyListeners();
      },
      onDisconnected: (reason) {
        if (_pairedDevice?.mode == TransportMode.nearby) {
          _pairedDevice = null;
          _setMessage(reason);
          notifyListeners();
        }
      },
      onTransferUpdate: _upsertTransfer,
      onFileReceived: _addReceivedFile,
      onError: (err) => _setMessage(err, isError: true),
    );

    _lan = LanDirectService(
      selfId: _selfId,
      selfPlatform: _platform,
      deviceName: _deviceName,
      onDevicesChanged: (list) {
        _lanDevices = list;
        notifyListeners();
      },
      onPairRequest: _handleIncomingRequest,
      onConnected: (partner) {
        _pendingDeviceId = null;
        _pairedDevice = partner;
        _setMessage('Paired with ${partner.name} (Direct Wi-Fi/Hotspot)');
        notifyListeners();
      },
      onDisconnected: (reason) {
        if (_pairedDevice?.mode == TransportMode.lan) {
          _pairedDevice = null;
          _setMessage(reason);
          notifyListeners();
        }
      },
      onTransferUpdate: _upsertTransfer,
      onFileReceived: _addReceivedFile,
      onError: (err) => _setMessage(err, isError: true),
    );

    await _lan.start();
    _localIps = await _lan.getLocalIps();
    if (_nearby.isSupported) {
      await _nearby.start(deviceName: _deviceName, autoAccept: _autoAccept);
    }

    _initialized = true;
    notifyListeners();
  }

  Future<void> setDeviceName(String name) async {
    final cleaned = name.trim();
    if (cleaned.isEmpty) return;
    _deviceName = cleaned;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('bd_device_name', cleaned);
    _lan.updateConfig(deviceName: _deviceName, autoAccept: _autoAccept);
    _nearby.updateConfig(deviceName: _deviceName, autoAccept: _autoAccept);
    notifyListeners();
  }

  Future<void> setAutoAccept(bool value) async {
    _autoAccept = value;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('bd_auto_accept', value);
    _lan.updateConfig(deviceName: _deviceName, autoAccept: _autoAccept);
    _nearby.updateConfig(deviceName: _deviceName, autoAccept: _autoAccept);
    notifyListeners();
  }

  void _handleIncomingRequest(IncomingPairRequest req) {
    _incomingRequest = req;
    notifyListeners();
  }

  void respondIncoming(bool accept) {
    final req = _incomingRequest;
    if (req == null) return;
    _incomingRequest = null;
    req.respond(accept);
    notifyListeners();
  }

  Future<void> connectTo(DiscoveredDevice device) async {
    _pendingDeviceId = device.id;
    _setMessage('Sending connection request to ${device.name}...');
    notifyListeners();

    if (device.mode == TransportMode.nearby) {
      await _nearby.requestConnection(device);
    } else {
      final ok = await _lan.requestPair(device);
      if (!ok) {
        _pendingDeviceId = null;
        notifyListeners();
      }
    }
  }

  Future<void> connectByIp(String ip) async {
    final found = await _lan.probeAndAddByIp(ip);
    if (found != null) {
      await connectTo(found);
    }
  }

  Future<void> disconnect() async {
    final current = _pairedDevice;
    if (current == null) return;
    if (current.mode == TransportMode.nearby) {
      await _nearby.disconnect();
    } else {
      await _lan.disconnect();
    }
    _pairedDevice = null;
    _pendingDeviceId = null;
    notifyListeners();
  }

  Future<void> pickAndSendFiles() async {
    final target = _pairedDevice;
    if (target == null) {
      _setMessage(
        'Connect to a nearby device first before sending files.',
        isError: true,
      );
      return;
    }

    final result = await FilePicker.platform.pickFiles(allowMultiple: true);
    if (result == null || result.files.isEmpty) return;

    for (final picked in result.files) {
      final path = picked.path;
      if (path == null) continue;
      final file = File(path);
      if (!await file.exists()) continue;
      if (target.mode == TransportMode.nearby) {
        await _nearby.sendFile(file);
      } else {
        await _lan.sendFile(file);
      }
    }
  }

  Future<void> refreshDiscovery() async {
    _localIps = await _lan.getLocalIps();
    if (_nearby.isSupported && !_nearby.isRunning) {
      await _nearby.start(deviceName: _deviceName, autoAccept: _autoAccept);
    }
    _setMessage('Scanning for nearby Android & Windows devices...');
    notifyListeners();
  }

  void clearMessage() {
    _lastMessage = null;
    notifyListeners();
  }

  void _setMessage(String msg, {bool isError = false}) {
    _lastMessage = msg;
    _lastMessageIsError = isError;
    notifyListeners();
  }

  void _upsertTransfer(TransferItem item) {
    final idx = _transfers.indexWhere((t) => t.id == item.id);
    if (idx >= 0) {
      _transfers[idx] = item;
    } else {
      _transfers.insert(0, item);
    }
    notifyListeners();
  }

  void _addReceivedFile(ReceivedFileItem file) {
    _receivedFiles.insert(0, file);
    _setMessage('Received "${file.fileName}" from ${file.fromName}!');
    notifyListeners();
  }

  @override
  void dispose() {
    _nearby.stop();
    _lan.stop();
    super.dispose();
  }
}
