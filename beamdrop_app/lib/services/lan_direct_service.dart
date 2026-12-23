import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../models/models.dart';

/// High-speed cross-platform discovery & Turbo TCP raw socket file transfer for
/// Android <-> Windows (both ways!) and Android <-> Android over Wi-Fi or Hotspot.
/// Uses 1 MB buffered RandomAccessFile I/O + TCP_NODELAY for maximum throughput.
class LanDirectService {
  static const int discoveryPort = 48320;
  static const int transferPort = 48321;
  static const int turboTcpPort = 48322;
  static const int chunkBytes = 1024 * 1024; // 1 MB turbo buffer
  static const List<int> _turboMagic = [0x42, 0x44, 0x54, 0x50]; // "BDTP"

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
  ServerSocket? _turboServer;
  Timer? _beaconTimer;
  Timer? _pruneTimer;

  final Map<String, DiscoveredDevice> _devices = {};
  final Map<String, Completer<bool>> _pendingResponses = {};

  String _deviceName;
  bool _autoAccept = false;
  int _activePort = transferPort;
  int _activeTurboPort = turboTcpPort;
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
  int get listeningTurboPort => _activeTurboPort;
  DiscoveredDevice? get partner => _partner;

  void updateConfig({required String deviceName, required bool autoAccept}) {
    _deviceName = deviceName;
    _autoAccept = autoAccept;
  }

  Future<void> start() async {
    await _startHttpServer();
    await _startTurboServer();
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
    await _turboServer?.close();
    _udpSocket = null;
    _httpServer = null;
    _turboServer = null;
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

  Future<void> _startTurboServer() async {
    try {
      _turboServer = await ServerSocket.bind(
        InternetAddress.anyIPv4,
        turboTcpPort,
        shared: true,
      );
    } catch (_) {
      _turboServer = await ServerSocket.bind(InternetAddress.anyIPv4, 0);
    }
    _activeTurboPort = _turboServer!.port;
    _turboServer!.listen(
      (socket) {
        socket.setOption(SocketOption.tcpNoDelay, true);
        _handleTurboIncoming(socket);
      },
      onError: (_) {},
    );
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
    } catch (_) {}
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
        'turboPort': _activeTurboPort,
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
      final turboPort = (msg['turboPort'] as num?)?.toInt();

      _devices[id] = DiscoveredDevice(
        id: id,
        name: name,
        platform: platform,
        mode: TransportMode.lan,
        host: datagram.address.address,
        port: port,
        turboPort: turboPort,
        lastSeen: DateTime.now(),
      );
      onDevicesChanged(_devices.values.toList());
    } catch (_) {}
  }

  /// Turbo raw TCP receiver: reads 4-byte magic + 4-byte metadata length +
  /// JSON header, then streams raw file bytes directly into a buffered RandomAccessFile.
  Future<void> _handleTurboIncoming(Socket socket) async {
    RandomAccessFile? raf;
    String? destPath;
    String transferId = 'turbo-rx-${DateTime.now().millisecondsSinceEpoch}';
    String safeName = 'received_file';
    int totalBytes = 0;
    int received = 0;

    try {
      final headerBuf = BytesBuilder(copy: false);
      int? metaLen;
      bool headerParsed = false;

      final stopwatch = Stopwatch()..start();
      int lastEmitMs = 0;
      int lastBytes = 0;
      double smoothedSpeed = 0;

      // Batch incoming socket chunks in memory up to 1 MB before disk write
      final writeBuf = BytesBuilder(copy: false);

      await for (final chunk in socket) {
        if (!headerParsed) {
          headerBuf.add(chunk);
          final bytes = headerBuf.toBytes();
          if (metaLen == null) {
            if (bytes.length < 8) continue;
            if (bytes[0] != _turboMagic[0] ||
                bytes[1] != _turboMagic[1] ||
                bytes[2] != _turboMagic[2] ||
                bytes[3] != _turboMagic[3]) {
              socket.add(utf8.encode('ERR_MAGIC\n'));
              await socket.flush();
              await socket.close();
              return;
            }
            final bd = ByteData.sublistView(bytes, 4, 8);
            metaLen = bd.getUint32(0, Endian.big);
            if (metaLen <= 0 || metaLen > 65536) {
              socket.add(utf8.encode('ERR_META\n'));
              await socket.flush();
              await socket.close();
              return;
            }
          }

          if (bytes.length < 8 + metaLen) continue;
          final metaJson = utf8.decode(bytes.sublist(8, 8 + metaLen));
          final meta = jsonDecode(metaJson) as Map<String, dynamic>;
          final senderId = (meta['senderId'] as String?) ?? '';
          if (_partner == null || _partner!.id != senderId) {
            socket.add(utf8.encode('ERR_UNPAIRED\n'));
            await socket.flush();
            await socket.close();
            return;
          }

          final rawName = (meta['name'] as String?) ?? 'received_file';
          safeName = p.basename(rawName).replaceAll(RegExp(r'[\\/:*?"<>|]'), '_');
          totalBytes = (meta['size'] as num?)?.toInt() ?? 0;
          transferId = 'turbo-rx-${DateTime.now().millisecondsSinceEpoch}';

          final saveDir = await _resolveDownloadDir();
          await saveDir.create(recursive: true);
          destPath = _uniquePath(saveDir.path, safeName);
          raf = await File(destPath).open(mode: FileMode.write);
          headerParsed = true;

          // Write any payload bytes that arrived in the same packet as the header
          if (bytes.length > 8 + metaLen) {
            final remainder = bytes.sublist(8 + metaLen);
            writeBuf.add(remainder);
            received += remainder.length;
          }
          headerBuf.clear();
        } else {
          writeBuf.add(chunk);
          received += chunk.length;
        }

        if (writeBuf.length >= chunkBytes) {
          await raf!.writeFrom(writeBuf.takeBytes());
        }

        final nowMs = stopwatch.elapsedMilliseconds;
        if (nowMs - lastEmitMs >= 180) {
          final deltaMs = nowMs - lastEmitMs;
          final instSpeed = ((received - lastBytes) * 1000.0) / (deltaMs > 0 ? deltaMs : 1);
          smoothedSpeed = smoothedSpeed == 0 ? instSpeed : (smoothedSpeed * 0.6 + instSpeed * 0.4);
          lastEmitMs = nowMs;
          lastBytes = received;

          onTransferUpdate(
            TransferItem(
              id: transferId,
              fileName: safeName,
              totalBytes: totalBytes > 0 ? totalBytes : received,
              transferredBytes: received,
              speedBytesPerSec: smoothedSpeed,
              direction: TransferDirection.receive,
              mode: TransportMode.lan,
              status: TransferStatus.active,
            ),
          );
        }
      }

      if (raf != null && writeBuf.isNotEmpty) {
        await raf.writeFrom(writeBuf.takeBytes());
      }
      await raf?.flush();
      await raf?.close();
      raf = null;

      if (!headerParsed || destPath == null) {
        socket.add(utf8.encode('ERR_INCOMPLETE\n'));
        await socket.flush();
        await socket.close();
        return;
      }

      final avgSpeed = stopwatch.elapsedMilliseconds > 0
          ? (received * 1000.0) / stopwatch.elapsedMilliseconds
          : 0.0;

      socket.add(utf8.encode('OK:$received\n'));
      await socket.flush();
      await socket.close();

      onTransferUpdate(
        TransferItem(
          id: transferId,
          fileName: safeName,
          totalBytes: totalBytes > 0 ? totalBytes : received,
          transferredBytes: received,
          speedBytesPerSec: avgSpeed,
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
    } catch (e) {
      await raf?.close();
      if (destPath != null) {
        try {
          final f = File(destPath);
          if (await f.exists()) await f.delete();
        } catch (_) {}
      }
      onTransferUpdate(
        TransferItem(
          id: transferId,
          fileName: safeName,
          totalBytes: totalBytes,
          transferredBytes: received,
          direction: TransferDirection.receive,
          mode: TransportMode.lan,
          status: TransferStatus.failed,
          error: '$e',
        ),
      );
      try {
        await socket.close();
      } catch (_) {}
    }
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
          'turboPort': _activeTurboPort,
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
          turboPort: (body['turboPort'] as num?)?.toInt(),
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
            'turboPort': _activeTurboPort,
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
          'turboPort': _activeTurboPort,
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

      // Fast HTTP fallback for older peer versions
      if (req.method == 'POST' && path == '/receive') {
        final senderId = req.headers.value('x-sender-id') ?? '';
        if (_partner == null || _partner!.id != senderId) {
          _sendJson(req.response, HttpStatus.forbidden, {'error': 'Pairing required.'});
          return;
        }

        final rawName = Uri.decodeComponent(req.headers.value('x-file-name') ?? 'received_file');
        final safeName = p.basename(rawName).replaceAll(RegExp(r'[\\/:*?"<>|]'), '_');
        final totalBytes = req.contentLength;
        final transferId = 'lan-rx-${DateTime.now().millisecondsSinceEpoch}';

        final saveDir = await _resolveDownloadDir();
        await saveDir.create(recursive: true);
        final destPath = _uniquePath(saveDir.path, safeName);
        final raf = await File(destPath).open(mode: FileMode.write);
        final writeBuf = BytesBuilder(copy: false);

        var received = 0;
        var lastBytes = 0;
        var lastEmit = 0;
        double speed = 0;
        final sw = Stopwatch()..start();

        await for (final chunk in req) {
          writeBuf.add(chunk);
          received += chunk.length;
          if (writeBuf.length >= chunkBytes) {
            await raf.writeFrom(writeBuf.takeBytes());
          }
          final nowMs = sw.elapsedMilliseconds;
          if (nowMs - lastEmit >= 180) {
            final dt = nowMs - lastEmit;
            final inst = ((received - lastBytes) * 1000.0) / (dt > 0 ? dt : 1);
            speed = speed == 0 ? inst : (speed * 0.6 + inst * 0.4);
            lastEmit = nowMs;
            lastBytes = received;
            onTransferUpdate(
              TransferItem(
                id: transferId,
                fileName: safeName,
                totalBytes: totalBytes > 0 ? totalBytes : received,
                transferredBytes: received,
                speedBytesPerSec: speed,
                direction: TransferDirection.receive,
                mode: TransportMode.lan,
                status: TransferStatus.active,
              ),
            );
          }
        }
        if (writeBuf.isNotEmpty) await raf.writeFrom(writeBuf.takeBytes());
        await raf.flush();
        await raf.close();

        final avgSpeed = sw.elapsedMilliseconds > 0
            ? (received * 1000.0) / sw.elapsedMilliseconds
            : 0.0;
        onTransferUpdate(
          TransferItem(
            id: transferId,
            fileName: safeName,
            totalBytes: received,
            transferredBytes: received,
            speedBytesPerSec: avgSpeed,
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
        turboPort: (body['turboPort'] as num?)?.toInt(),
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
          'turboPort': _activeTurboPort,
        }),
      );
      final res = await req.close();
      final body = jsonDecode(await utf8.decoder.bind(res).join()) as Map<String, dynamic>;
      if (body['accepted'] == true) {
        final connected = target.copyWith(
          name: (body['name'] as String?) ?? target.name,
          platform: (body['platform'] as String?) ?? target.platform,
          turboPort: (body['turboPort'] as num?)?.toInt() ?? target.turboPort,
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

  /// Sends a file at maximum Wi-Fi / Hotspot speed using Turbo raw TCP sockets
  /// with 1 MB buffered RandomAccessFile reads and TCP_NODELAY.
  Future<void> sendFile(File file) async {
    final target = _partner;
    if (target == null || target.host == null || target.port == null) {
      onError('Connect to a device first.');
      return;
    }

    if (target.turboPort != null) {
      final ok = await _sendFileTurboTcp(file, target);
      if (ok) return;
    }
    await _sendFileHttpFallback(file, target);
  }

  Future<bool> _sendFileTurboTcp(File file, DiscoveredDevice target) async {
    final name = p.basename(file.path);
    final size = await file.length();
    final transferId = 'turbo-tx-${DateTime.now().millisecondsSinceEpoch}';
    Socket? socket;
    RandomAccessFile? raf;

    try {
      socket = await Socket.connect(
        target.host!,
        target.turboPort!,
        timeout: const Duration(seconds: 5),
      );
      socket.setOption(SocketOption.tcpNoDelay, true);

      final metaBytes = utf8.encode(
        jsonEncode({'senderId': selfId, 'name': name, 'size': size}),
      );
      final header = ByteData(8);
      header.setUint8(0, _turboMagic[0]);
      header.setUint8(1, _turboMagic[1]);
      header.setUint8(2, _turboMagic[2]);
      header.setUint8(3, _turboMagic[3]);
      header.setUint32(4, metaBytes.length, Endian.big);

      socket.add(header.buffer.asUint8List());
      socket.add(metaBytes);

      raf = await file.open(mode: FileMode.read);
      final buffer = Uint8List(chunkBytes);
      int sent = 0;
      int lastBytes = 0;
      int lastEmitMs = 0;
      double smoothedSpeed = 0;
      final sw = Stopwatch()..start();

      onTransferUpdate(
        TransferItem(
          id: transferId,
          fileName: name,
          totalBytes: size,
          transferredBytes: 0,
          direction: TransferDirection.send,
          mode: TransportMode.lan,
          status: TransferStatus.active,
        ),
      );

      while (sent < size) {
        final readCount = await raf.readInto(buffer);
        if (readCount <= 0) break;
        if (readCount == buffer.length) {
          socket.add(Uint8List.fromList(buffer));
        } else {
          socket.add(Uint8List.fromList(buffer.sublist(0, readCount)));
        }
        sent += readCount;

        // Periodically flush backpressure every 4 MB so RAM stays low and speed stays pinned high
        if (sent % (4 * 1024 * 1024) == 0) {
          await socket.flush();
        }

        final nowMs = sw.elapsedMilliseconds;
        if (nowMs - lastEmitMs >= 180 || sent >= size) {
          final dt = nowMs - lastEmitMs;
          final inst = ((sent - lastBytes) * 1000.0) / (dt > 0 ? dt : 1);
          smoothedSpeed = smoothedSpeed == 0 ? inst : (smoothedSpeed * 0.6 + inst * 0.4);
          lastEmitMs = nowMs;
          lastBytes = sent;
          onTransferUpdate(
            TransferItem(
              id: transferId,
              fileName: name,
              totalBytes: size,
              transferredBytes: sent,
              speedBytesPerSec: smoothedSpeed,
              direction: TransferDirection.send,
              mode: TransportMode.lan,
              status: TransferStatus.active,
            ),
          );
        }
      }

      await raf.close();
      raf = null;
      await socket.flush();

      // Wait briefly for receiver ACK
      final ackFuture = utf8.decoder.bind(socket).join().timeout(
            const Duration(seconds: 15),
            onTimeout: () => 'OK',
          );
      await socket.close();
      final ack = await ackFuture;

      if (ack.startsWith('ERR_')) {
        throw Exception(ack.trim());
      }

      final avgSpeed = sw.elapsedMilliseconds > 0
          ? (sent * 1000.0) / sw.elapsedMilliseconds
          : 0.0;

      onTransferUpdate(
        TransferItem(
          id: transferId,
          fileName: name,
          totalBytes: size,
          transferredBytes: size,
          speedBytesPerSec: avgSpeed,
          direction: TransferDirection.send,
          mode: TransportMode.lan,
          status: TransferStatus.completed,
        ),
      );
      return true;
    } catch (_) {
      await raf?.close();
      try {
        socket?.destroy();
      } catch (_) {}
      return false;
    }
  }

  Future<void> _sendFileHttpFallback(File file, DiscoveredDevice target) async {
    final name = p.basename(file.path);
    final size = await file.length();
    final transferId = 'lan-tx-${DateTime.now().millisecondsSinceEpoch}';

    final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
    try {
      final req = await client.postUrl(
        Uri.parse('http://${target.host}:${target.port}/receive'),
      );
      req.bufferOutput = false;
      req.contentLength = size;
      req.headers.set('x-sender-id', selfId);
      req.headers.set('x-file-name', Uri.encodeComponent(name));
      req.headers.contentType = ContentType.binary;

      var sent = 0;
      var lastBytes = 0;
      var lastEmit = 0;
      double speed = 0;
      final sw = Stopwatch()..start();

      final stream = file.openRead().map((chunk) {
        sent += chunk.length;
        final nowMs = sw.elapsedMilliseconds;
        if (nowMs - lastEmit >= 180 || sent >= size) {
          final dt = nowMs - lastEmit;
          final inst = ((sent - lastBytes) * 1000.0) / (dt > 0 ? dt : 1);
          speed = speed == 0 ? inst : (speed * 0.6 + inst * 0.4);
          lastEmit = nowMs;
          lastBytes = sent;
          onTransferUpdate(
            TransferItem(
              id: transferId,
              fileName: name,
              totalBytes: size,
              transferredBytes: sent,
              speedBytesPerSec: speed,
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
        final avgSpeed = sw.elapsedMilliseconds > 0
            ? (size * 1000.0) / sw.elapsedMilliseconds
            : 0.0;
        onTransferUpdate(
          TransferItem(
            id: transferId,
            fileName: name,
            totalBytes: size,
            transferredBytes: size,
            speedBytesPerSec: avgSpeed,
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
