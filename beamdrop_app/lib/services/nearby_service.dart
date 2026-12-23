import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:nearby_connections/nearby_connections.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';

import '../models/models.dart';

/// Offline Android <-> Android discovery & file transfer powered by
/// Google Nearby Connections (Bluetooth + BLE + Wi-Fi Direct).
/// Safely becomes a no-op on Windows.
class NearbyService {
  static const String _serviceId = 'com.beamdrop.app';
  // P2P_POINT_TO_POINT negotiates the highest-bandwidth 1:1 Wi-Fi Direct/BLE link.
  static const Strategy _strategy = Strategy.P2P_POINT_TO_POINT;

  final void Function(List<DiscoveredDevice> devices) onDevicesChanged;
  final void Function(IncomingPairRequest request) onPairRequest;
  final void Function(DiscoveredDevice partner) onConnected;
  final void Function(String reason) onDisconnected;
  final void Function(TransferItem item) onTransferUpdate;
  final void Function(ReceivedFileItem file) onFileReceived;
  final void Function(String message) onError;

  final Map<String, DiscoveredDevice> _devices = {};
  final Map<int, String> _incomingMetaNames = {};
  final Map<int, int> _incomingMetaSizes = {};
  final Map<int, String> _incomingTempUris = {};
  final Set<int> _completedPayloadIds = {};
  final Map<int, Stopwatch> _transferTimers = {};
  final Map<int, int> _lastEmitMs = {};
  final Map<int, int> _lastEmitBytes = {};
  final Map<int, double> _smoothedSpeeds = {};

  bool _running = false;
  bool _autoAccept = false;
  String _deviceName = 'Android Device';
  String? _connectedEndpointId;

  NearbyService({
    required this.onDevicesChanged,
    required this.onPairRequest,
    required this.onConnected,
    required this.onDisconnected,
    required this.onTransferUpdate,
    required this.onFileReceived,
    required this.onError,
  });

  bool get isSupported => !kIsWeb && Platform.isAndroid;
  bool get isRunning => _running;
  bool get isConnected => _connectedEndpointId != null;

  void updateConfig({required String deviceName, required bool autoAccept}) {
    _deviceName = deviceName;
    _autoAccept = autoAccept;
  }

  Future<bool> _ensurePermissions() async {
    if (!isSupported) return false;
    final statuses = await [
      Permission.location,
      Permission.bluetooth,
      Permission.bluetoothAdvertise,
      Permission.bluetoothConnect,
      Permission.bluetoothScan,
      Permission.nearbyWifiDevices,
    ].request();

    final locationOk = statuses[Permission.location]?.isGranted ?? false;
    final btConnect = statuses[Permission.bluetoothConnect]?.isGranted ?? true;
    final btScan = statuses[Permission.bluetoothScan]?.isGranted ?? true;
    final btAdv = statuses[Permission.bluetoothAdvertise]?.isGranted ?? true;

    if (!locationOk || !btConnect || !btScan || !btAdv) {
      onError(
        'Please grant Nearby, Bluetooth, and Location permissions to discover Android devices offline.',
      );
      return false;
    }
    return true;
  }

  Future<void> start({
    required String deviceName,
    required bool autoAccept,
  }) async {
    if (!isSupported) return;
    _deviceName = deviceName;
    _autoAccept = autoAccept;
    if (_running) return;

    final ok = await _ensurePermissions();
    if (!ok) return;

    try {
      _running = true;
      await Nearby().startAdvertising(
        _deviceName,
        _strategy,
        serviceId: _serviceId,
        onConnectionInitiated: _handleConnectionInitiated,
        onConnectionResult: _handleConnectionResult,
        onDisconnected: _handleDisconnected,
      );
      await Nearby().startDiscovery(
        _deviceName,
        _strategy,
        serviceId: _serviceId,
        onEndpointFound: (endpointId, name, serviceId) {
          _devices[endpointId] = DiscoveredDevice(
            id: endpointId,
            name: name,
            platform: 'android',
            mode: TransportMode.nearby,
            lastSeen: DateTime.now(),
          );
          onDevicesChanged(_devices.values.toList());
        },
        onEndpointLost: (endpointId) {
          if (endpointId != null) {
            _devices.remove(endpointId);
            onDevicesChanged(_devices.values.toList());
          }
        },
      );
    } catch (e) {
      _running = false;
      onError('Offline Bluetooth/Nearby start failed: $e');
    }
  }

  Future<void> stop() async {
    if (!isSupported) return;
    try {
      await Nearby().stopAdvertising();
      await Nearby().stopDiscovery();
      await Nearby().stopAllEndpoints();
    } catch (_) {}
    _running = false;
    _connectedEndpointId = null;
    _devices.clear();
    onDevicesChanged(const []);
  }

  Future<void> requestConnection(DiscoveredDevice device) async {
    if (!isSupported) return;
    try {
      await Nearby().requestConnection(
        _deviceName,
        device.id,
        onConnectionInitiated: _handleConnectionInitiated,
        onConnectionResult: _handleConnectionResult,
        onDisconnected: _handleDisconnected,
      );
    } catch (e) {
      onError('Connection failed: $e');
    }
  }

  Future<void> disconnect() async {
    if (!isSupported) return;
    final id = _connectedEndpointId;
    if (id != null) {
      try {
        await Nearby().disconnectFromEndpoint(id);
      } catch (_) {}
    }
    _connectedEndpointId = null;
    onDisconnected('Disconnected');
  }

  void _handleConnectionInitiated(String endpointId, ConnectionInfo info) {
    final device = DiscoveredDevice(
      id: endpointId,
      name: info.endpointName,
      platform: 'android',
      mode: TransportMode.nearby,
      lastSeen: DateTime.now(),
    );
    _devices[endpointId] = device;
    onDevicesChanged(_devices.values.toList());

    if (_autoAccept) {
      _accept(endpointId);
      return;
    }

    onPairRequest(
      IncomingPairRequest(
        requestId: endpointId,
        from: device,
        respond: (accept) {
          if (accept) {
            _accept(endpointId);
          } else {
            Nearby().rejectConnection(endpointId);
          }
        },
      ),
    );
  }

  Future<void> _accept(String endpointId) async {
    try {
      await Nearby().acceptConnection(
        endpointId,
        onPayLoadRecieved: _onPayloadReceived,
        onPayloadTransferUpdate: _onPayloadTransferUpdate,
      );
    } catch (e) {
      onError('Failed to accept connection: $e');
    }
  }

  void _handleConnectionResult(String endpointId, Status status) {
    if (status == Status.CONNECTED) {
      _connectedEndpointId = endpointId;
      final partner = _devices[endpointId] ??
          DiscoveredDevice(
            id: endpointId,
            name: 'Android Device',
            platform: 'android',
            mode: TransportMode.nearby,
            lastSeen: DateTime.now(),
          );
      onConnected(partner);
    } else if (status == Status.REJECTED) {
      onError('Connection declined by the other device.');
    } else {
      onError('Connection error.');
    }
  }

  void _handleDisconnected(String endpointId) {
    if (_connectedEndpointId == endpointId) {
      _connectedEndpointId = null;
      onDisconnected('Paired Android device disconnected.');
    }
  }

  Future<void> _onPayloadReceived(String endpointId, Payload payload) async {
    if (payload.type == PayloadType.BYTES && payload.bytes != null) {
      try {
        final raw = utf8.decode(payload.bytes!);
        final data = jsonDecode(raw) as Map<String, dynamic>;
        if (data['kind'] == 'file-meta') {
          final pid = data['payloadId'] as int;
          _incomingMetaNames[pid] = data['name'] as String? ?? 'received_file';
          _incomingMetaSizes[pid] = (data['size'] as num?)?.toInt() ?? 0;
          await _tryFinalizeIncomingFile(endpointId, pid);
        }
      } catch (_) {}
      return;
    }

    if (payload.type == PayloadType.FILE && payload.uri != null) {
      _incomingTempUris[payload.id] = payload.uri!;
      await _tryFinalizeIncomingFile(endpointId, payload.id);
    }
  }

  Future<void> _onPayloadTransferUpdate(
    String endpointId,
    PayloadTransferUpdate update,
  ) async {
    final pid = update.id;
    final name = _incomingMetaNames[pid] ?? 'Incoming file';
    final status = switch (update.status) {
      PayloadStatus.SUCCESS => TransferStatus.completed,
      PayloadStatus.FAILURE || PayloadStatus.CANCELED => TransferStatus.failed,
      _ => TransferStatus.active,
    };

    if (update.totalBytes > 0) {
      final sw = _transferTimers.putIfAbsent(pid, () => Stopwatch()..start());
      final nowMs = sw.elapsedMilliseconds;
      final prevMs = _lastEmitMs[pid] ?? 0;
      final prevBytes = _lastEmitBytes[pid] ?? 0;
      double speed = _smoothedSpeeds[pid] ?? 0;

      if (status == TransferStatus.active && nowMs - prevMs < 180) {
        return;
      }

      if (nowMs > prevMs) {
        final inst = ((update.bytesTransferred - prevBytes) * 1000.0) / (nowMs - prevMs);
        speed = speed == 0 ? inst : (speed * 0.6 + inst * 0.4);
      }
      if (status == TransferStatus.completed && nowMs > 0) {
        speed = (update.bytesTransferred * 1000.0) / nowMs;
      }
      _lastEmitMs[pid] = nowMs;
      _lastEmitBytes[pid] = update.bytesTransferred;
      _smoothedSpeeds[pid] = speed;

      onTransferUpdate(
        TransferItem(
          id: 'nearby-$pid',
          fileName: name,
          totalBytes: update.totalBytes,
          transferredBytes: update.bytesTransferred,
          speedBytesPerSec: speed,
          direction: _incomingTempUris.containsKey(pid)
              ? TransferDirection.receive
              : TransferDirection.send,
          mode: TransportMode.nearby,
          status: status,
        ),
      );

      if (status != TransferStatus.active) {
        _transferTimers.remove(pid);
        _lastEmitMs.remove(pid);
        _lastEmitBytes.remove(pid);
        _smoothedSpeeds.remove(pid);
      }
    }

    if (update.status == PayloadStatus.SUCCESS &&
        _incomingTempUris.containsKey(pid)) {
      _completedPayloadIds.add(pid);
      await _tryFinalizeIncomingFile(endpointId, pid);
    }
  }

  Future<void> _tryFinalizeIncomingFile(
    String endpointId,
    int payloadId,
  ) async {
    if (!_completedPayloadIds.contains(payloadId)) return;
    final uri = _incomingTempUris[payloadId];
    final fileName = _incomingMetaNames[payloadId];
    if (uri == null || fileName == null) return;

    _completedPayloadIds.remove(payloadId);
    _incomingTempUris.remove(payloadId);
    final size = _incomingMetaSizes.remove(payloadId) ?? 0;
    _incomingMetaNames.remove(payloadId);

    try {
      final baseDir = await getExternalStorageDirectory() ??
          await getApplicationDocumentsDirectory();
      final saveDir = Directory(p.join(baseDir.path, 'BeamDrop'));
      await saveDir.create(recursive: true);

      final safeName = p.basename(fileName).replaceAll(RegExp(r'[\\/:*?"<>|]'), '_');
      final destPath = _uniquePath(saveDir.path, safeName);
      final moved = await Nearby().copyFileAndDeleteOriginal(uri, destPath);
      if (moved) {
        final f = File(destPath);
        final actualSize = await f.exists() ? await f.length() : size;
        onFileReceived(
          ReceivedFileItem(
            id: 'nearby-rx-$payloadId',
            fileName: p.basename(destPath),
            savedPath: destPath,
            sizeBytes: actualSize,
            fromName: _devices[endpointId]?.name ?? 'Android Device',
            mode: TransportMode.nearby,
            receivedAt: DateTime.now(),
          ),
        );
      }
    } catch (e) {
      onError('Failed saving received file: $e');
    }
  }

  String _uniquePath(String dir, String fileName) {
    var candidate = p.join(dir, fileName);
    if (!File(candidate).existsSync()) return candidate;
    final stem = p.basenameWithoutExtension(fileName);
    final ext = p.extension(fileName);
    var counter = 2;
    while (File(candidate).existsSync()) {
      candidate = p.join(dir, '$stem ($counter)$ext');
      counter++;
    }
    return candidate;
  }

  Future<void> sendFile(File file) async {
    final endpointId = _connectedEndpointId;
    if (endpointId == null) {
      onError('Connect to an Android device first.');
      return;
    }
    final name = p.basename(file.path);
    final size = await file.length();
    try {
      final payloadId = await Nearby().sendFilePayload(endpointId, file.path);
      final meta = jsonEncode({
        'kind': 'file-meta',
        'payloadId': payloadId,
        'name': name,
        'size': size,
      });
      await Nearby().sendBytesPayload(
        endpointId,
        Uint8List.fromList(utf8.encode(meta)),
      );
      onTransferUpdate(
        TransferItem(
          id: 'nearby-$payloadId',
          fileName: name,
          totalBytes: size,
          transferredBytes: 0,
          direction: TransferDirection.send,
          mode: TransportMode.nearby,
          status: TransferStatus.active,
        ),
      );
    } catch (e) {
      onError('Failed sending $name: $e');
    }
  }
}
