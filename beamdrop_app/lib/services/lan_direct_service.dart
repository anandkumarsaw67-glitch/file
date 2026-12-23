import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../models/models.dart';

/// Direct cross-platform discovery & streaming file transfer for
/// Android <-> Windows (both ways!) and Android <-> Android over Wi-Fi or Hotspot.
/// Pure dart:io — zero C++ native plugin issues on Windows.
class LanDirectService {
  static const int discoveryPort = 48320;
  static const int transferPort = 48321;

  final String selfId;
  final String selfPlatform;
  final void Function(List<DiscoveredDevice> devices) onDevicesChanged;
  final void Function(IncomingPairRequest request) onPairRequest;
  final void Function(DiscoveredDevice partner) onConnected;
  final void Function(String reason) onDisconnected;
  final void Function(TransferItem item) onTransferUpdate;
  final void Function(ReceivedFileItem file) onFileReceived;
  final void Function(String message) onError;

  RawDatagramSocket? _udpSocket;
  HttpServer? _httpServer;
  Timer? _beaconTimer;
  Timer? _pruneTimer;

  final Map<String, DiscoveredDevice> _devices = {};
  final Map<String, Completer<bool>> _pendingResponses = {};

  String _deviceName;
  bool _autoAccept = false;
  int _activePort = transferPort;
  DiscoveredDevice? _partner;

  LanDirectService({
    required this.selfId,
    required this.selfPlatform,
    required String deviceName,
    required this.onDevicesChanged,
    required this.onPairRequest,
    required this.onConnected,
    required this.onDisconnected,
    required this.onTransferUpdate,
    required this.onFileReceived,
    required this.onError,
  }) : _deviceName = deviceName;

  int get listeningPort => _activePort;
  DiscoveredDevice? get partner => _partner;

  void updateConfig({required String deviceName, required bool autoAccept}) {
    _deviceName = deviceName;
    _autoAccept = autoAccept;
  }

  Future<void> start() async {
    await _startHttpServer();
    await _startUdpDiscovery();
    _pruneTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      final now = DateTime.now();
      final before = _devices.length;
      _devices.removeWhere((_, d) => now.difference(d.lastSeen).inSeconds > 10);
      if (_devices.length != before) {
        onDevicesChanged(_devices.values.toList());
      }
    });
  }

  Future<void> stop() async {
    _beaconTimer?.cancel();
    _pruneTimer?.cancel();
    _udpSocket?.close();
    await _httpServer?.close(force: true);
    _udpSocket = null;
    _httpServer = null;
    _devices.clear();
  }

  Future<List<String>> getLocalIps() async {
    final ips = <String>[];
    try {
      final interfaces = await NetworkInterface.list(
        type: InternetAddressType.IPv4,
        includeLoopback: false,
      );
      for (final iface in interfaces) {
        for (final addr in iface.addresses) {
          if (!addr.isLoopback) ips.add(addr.address);
        }
      }
    } catch (_) {}
    return ips;
  }

  Future<void> _startHttpServer() async {
    try {
      _httpServer = await HttpServer.bind(
        InternetAddress.anyIPv4,
        transferPort,
        shared: true,
      );
    } catch (_) {
      _httpServer = await HttpServer.bind(InternetAddress.anyIPv4, 0);
    }
    _activePort = _httpServer!.port;
    _httpServer!.listen(_handleHttpRequest, onError: (_) {});
  }

  Future<void> _startUdpDiscovery() async {
    try {
      _udpSocket = await RawDatagramSocket.bind(
        InternetAddress.anyIPv4,
        discoveryPort,
        reuseAddress: true,
      );
      _udpSocket!.broadcastEnabled = true;
      _udpSocket!.listen((event) {
        if (event != RawSocketEvent.read) return;
        final datagram = _udpSocket!.receive();
        if (datagram == null) return;
        _handleBeacon(datagram);
      });

      _broadcastBeacon();
      _beaconTimer = Timer.periodic(
        const Duration(seconds: 2),
        (_) => _broadcastBeacon(),
      );
    } catch (_) {
      // Even if UDP broadcast port is restricted, manual IP connect still works!
    }
  }

  void _broadcastBeacon() {
    final socket = _udpSocket;
    if (socket == null) return;
    final payload = utf8.encode(
      jsonEncode({
        'app': 'beamdrop',
        'id': selfId,
        'name': _deviceName,
        'platform': selfPlatform,
        'port': _activePort,
      }),
    );
    try {
      socket.send(payload, InternetAddress('255.255.255.255'), discoveryPort);
    } catch (_) {}
  }

  void _handleBeacon(Datagram datagram) {
    try {
      final msg = jsonDecode(utf8.decode(datagram.data)) as Map<String, dynamic>;
      if (msg['app'] != 'beamdrop') return;
      final id = msg['id'] as String?;
      if (id == null || id == selfId) return;
      final name = (msg['name'] as String?) ?? 'Device';
      final platform = (msg['platform'] as String?) ?? 'other';
      final port = (msg['port'] as num?)?.toInt() ?? transferPort;

      _devices[id] = DiscoveredDevice(
        id: id,
        name: name,
        platform: platform,
        mode: TransportMode.lan,
        host: datagram.address.address,
        port: port,
        lastSeen: DateTime.now(),
      );
      onDevicesChanged(_devices.values.toList());
    } catch (_) {}
  }

  Future<void> _handleHttpRequest(HttpRequest req) async {
    try {
      final path = req.uri.path;
      if (req.method == 'GET' && path == '/ping') {
        _sendJson(req.response, HttpStatus.ok, {
          'app': 'beamdrop',
          'id': selfId,
          'name': _deviceName,
          'platform': selfPlatform,
          'port': _activePort,
        });
        return;
      }

      if (req.method == 'POST' && path == '/pair-request') {
        final body = await _readJson(req);
        final remote = DiscoveredDevice(
          id: body['id'] as String,
          name: (body['name'] as String?) ?? 'Remote Device',
          platform: (body['platform'] as String?) ?? 'other',
          mode: TransportMode.lan,
          host: (body['host'] as String?) ?? req.connectionInfo?.remoteAddress.address,
          port: (body['port'] as num?)?.toInt() ?? transferPort,
          lastSeen: DateTime.now(),
        );
        _devices[remote.id] = remote;
        onDevicesChanged(_devices.values.toList());

        if (_autoAccept) {
          _partner = remote;
          onConnected(remote);
          _sendJson(req.response, HttpStatus.ok, {
            'accepted': true,
            'id': selfId,
            'name': _deviceName,
            'platform': selfPlatform,
          });
          return;
        }

        final requestId = '${remote.id}-${DateTime.now().millisecondsSinceEpoch}';
        final completer = Completer<bool>();
        _pendingResponses[requestId] = completer;

        onPairRequest(
          IncomingPairRequest(
            requestId: requestId,
            from: remote,
            respond: (accept) {
              final c = _pendingResponses.remove(requestId);
              if (c != null && !c.isCompleted) c.complete(accept);
            },
          ),
        );

        final accepted = await completer.future.timeout(
          const Duration(seconds: 45),
          onTimeout: () => false,
        );
        if (accepted) {
          _partner = remote;
          onConnected(remote);
        }
        _sendJson(req.response, HttpStatus.ok, {
          'accepted': accepted,
          'id': selfId,
          'name': _deviceName,
          'platform': selfPlatform,
        });
        return;
      }

      if (req.method == 'POST' && path == '/unpair') {
        if (_partner != null) {
          _partner = null;
          onDisconnected('Paired device disconnected.');
        }
        _sendJson(req.response, HttpStatus.ok, {'ok': true});
        return;
      }

      if (req.method == 'POST' && path == '/receive') {
        final senderId = req.headers.value('x-sender-id') ?? '';
        if (_partner == null || _partner!.id != senderId) {
          _sendJson(
            req.response,
            HttpStatus.forbidden,
            {'error': 'Pairing required before sending files.'},
          );
          return;
        }

        final rawName = Uri.decodeComponent(
          req.headers.value('x-file-name') ?? 'received_file',
        );
        final safeName = p.basename(rawName).replaceAll(RegExp(r'[\\/:*?"<>|]'), '_');
        final totalBytes = req.contentLength;
        final transferId = 'lan-rx-${DateTime.now().millisecondsSinceEpoch}';

        final saveDir = await _resolveDownloadDir();
        await saveDir.create(recursive: true);
        final destPath = _uniquePath(saveDir.path, safeName);
        final file = File(destPath);
        final sink = file.openWrite();

        var received = 0;
        var lastEmit = 0;
        await for (final chunk in req) {
          sink.add(chunk);
          received += chunk.length;
          final nowMs = DateTime.now().millisecondsSinceEpoch;
          if (nowMs - lastEmit > 80) {
            lastEmit = nowMs;
            onTransferUpdate(
              TransferItem(
                id: transferId,
                fileName: safeName,
                totalBytes: totalBytes > 0 ? totalBytes : received,
                transferredBytes: received,
                direction: TransferDirection.receive,
                mode: TransportMode.lan,
                status: TransferStatus.active,
              ),
            );
          }
        }
        await sink.flush();
        await sink.close();

        onTransferUpdate(
          TransferItem(
            id: transferId,
            fileName: safeName,
            totalBytes: received,
            transferredBytes: received,
            direction: TransferDirection.receive,
            mode: TransportMode.lan,
            status: TransferStatus.completed,
          ),
        );

        onFileReceived(
          ReceivedFileItem(
            id: transferId,
            fileName: p.basename(destPath),
            savedPath: destPath,
            sizeBytes: received,
            fromName: _partner?.name ?? 'Remote Device',
            mode: TransportMode.lan,
            receivedAt: DateTime.now(),
          ),
        );

        _sendJson(req.response, HttpStatus.created, {'saved': true});
        return;
      }

      _sendJson(req.response, HttpStatus.notFound, {'error': 'Not found'});
    } catch (e) {
      try {
        _sendJson(req.response, HttpStatus.internalServerError, {'error': '$e'});
      } catch (_) {}
    }
  }

  Future<DiscoveredDevice?> probeAndAddByIp(String hostInput) async {
    final trimmed = hostInput.trim();
    if (trimmed.isEmpty) return null;
    final parts = trimmed.split(':');
    final host = parts[0];
    final port = parts.length > 1 ? int.tryParse(parts[1]) ?? transferPort : transferPort;

    final client = HttpClient()..connectionTimeout = const Duration(seconds: 4);
    try {
      final req = await client.getUrl(Uri.parse('http://$host:$port/ping'));
      final res = await req.close();
      if (res.statusCode != 200) return null;
      final body = jsonDecode(await utf8.decoder.bind(res).join()) as Map<String, dynamic>;
      if (body['app'] != 'beamdrop') return null;
      final dev = DiscoveredDevice(
        id: body['id'] as String,
        name: (body['name'] as String?) ?? host,
        platform: (body['platform'] as String?) ?? 'other',
        mode: TransportMode.lan,
        host: host,
        port: (body['port'] as num?)?.toInt() ?? port,
        lastSeen: DateTime.now(),
      );
      _devices[dev.id] = dev;
      onDevicesChanged(_devices.values.toList());
      return dev;
    } catch (e) {
      onError('Could not reach $host:$port. Check IP and firewall.');
      return null;
    } finally {
      client.close();
    }
  }

  Future<bool> requestPair(DiscoveredDevice target) async {
    if (target.host == null || target.port == null) return false;
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 5);
    try {
      final req = await client.postUrl(
        Uri.parse('http://${target.host}:${target.port}/pair-request'),
      );
      req.headers.contentType = ContentType.json;
      req.write(
        jsonEncode({
          'id': selfId,
          'name': _deviceName,
          'platform': selfPlatform,
          'port': _activePort,
        }),
      );
      final res = await req.close();
      final body = jsonDecode(await utf8.decoder.bind(res).join()) as Map<String, dynamic>;
      if (body['accepted'] == true) {
        final connected = target.copyWith(
          name: (body['name'] as String?) ?? target.name,
          platform: (body['platform'] as String?) ?? target.platform,
        );
        _partner = connected;
        onConnected(connected);
        return true;
      }
      onError('${target.name} declined the connection.');
      return false;
    } catch (e) {
      onError('Failed to connect to ${target.name}: $e');
      return false;
    } finally {
      client.close();
    }
  }

  Future<void> disconnect() async {
    final target = _partner;
    _partner = null;
    if (target != null && target.host != null && target.port != null) {
      final client = HttpClient()..connectionTimeout = const Duration(seconds: 3);
      try {
        final req = await client.postUrl(
          Uri.parse('http://${target.host}:${target.port}/unpair'),
        );
        await req.close();
      } catch (_) {} finally {
        client.close();
      }
    }
    onDisconnected('Disconnected');
  }

  Future<void> sendFile(File file) async {
    final target = _partner;
    if (target == null || target.host == null || target.port == null) {
      onError('Connect to a device first.');
      return;
    }
    final name = p.basename(file.path);
    final size = await file.length();
    final transferId = 'lan-tx-${DateTime.now().millisecondsSinceEpoch}';

    final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
    try {
      final req = await client.postUrl(
        Uri.parse('http://${target.host}:${target.port}/receive'),
      );
      req.contentLength = size;
      req.headers.set('x-sender-id', selfId);
      req.headers.set('x-file-name', Uri.encodeComponent(name));
      req.headers.contentType = ContentType.binary;

      var sent = 0;
      var lastEmit = 0;
      final stream = file.openRead().map((chunk) {
        sent += chunk.length;
        final nowMs = DateTime.now().millisecondsSinceEpoch;
        if (nowMs - lastEmit > 80 || sent >= size) {
          lastEmit = nowMs;
          onTransferUpdate(
            TransferItem(
              id: transferId,
              fileName: name,
              totalBytes: size,
              transferredBytes: sent,
              direction: TransferDirection.send,
              mode: TransportMode.lan,
              status: TransferStatus.active,
            ),
          );
        }
        return chunk;
      });

      await req.addStream(stream);
      final res = await req.close();
      if (res.statusCode >= 200 && res.statusCode < 300) {
        onTransferUpdate(
          TransferItem(
            id: transferId,
            fileName: name,
            totalBytes: size,
            transferredBytes: size,
            direction: TransferDirection.send,
            mode: TransportMode.lan,
            status: TransferStatus.completed,
          ),
        );
      } else {
        throw Exception('Receiver returned ${res.statusCode}');
      }
    } catch (e) {
      onTransferUpdate(
        TransferItem(
          id: transferId,
          fileName: name,
          totalBytes: size,
          transferredBytes: 0,
          direction: TransferDirection.send,
          mode: TransportMode.lan,
          status: TransferStatus.failed,
          error: '$e',
        ),
      );
      onError('Send failed for $name: $e');
    } finally {
      client.close();
    }
  }

  Future<Directory> _resolveDownloadDir() async {
    if (Platform.isWindows) {
      final dl = await getDownloadsDirectory();
      if (dl != null) return Directory(p.join(dl.path, 'BeamDrop'));
    } else if (Platform.isAndroid) {
      final ext = await getExternalStorageDirectory();
      if (ext != null) return Directory(p.join(ext.path, 'BeamDrop'));
    }
    final docs = await getApplicationDocumentsDirectory();
    return Directory(p.join(docs.path, 'BeamDrop'));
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

  Future<Map<String, dynamic>> _readJson(HttpRequest req) async {
    final text = await utf8.decoder.bind(req).join();
    if (text.trim().isEmpty) return {};
    return jsonDecode(text) as Map<String, dynamic>;
  }

  void _sendJson(HttpResponse res, int status, Map<String, dynamic> data) {
    res.statusCode = status;
    res.headers.contentType = ContentType.json;
    res.write(jsonEncode(data));
    res.close();
  }
}
