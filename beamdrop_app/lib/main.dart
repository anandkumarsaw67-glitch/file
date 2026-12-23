import 'package:flutter/material.dart';

import 'models/models.dart';
import 'services/beamdrop_controller.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const BeamDropApp());
}

class BeamDropApp extends StatelessWidget {
  const BeamDropApp({super.key});

  @override
  Widget build(BuildContext context) {
    const seed = Color(0xFF4F46E5);
    return MaterialApp(
      title: 'BeamDrop',
      debugShowCheckedModeBanner: false,
      themeMode: ThemeMode.system,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: seed,
          brightness: Brightness.light,
        ),
      ),
      darkTheme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: seed,
          brightness: Brightness.dark,
        ),
      ),
      home: const HomeScreen(),
    );
  }
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final BeamDropController _controller = BeamDropController();
  bool _dialogShowing = false;

  @override
  void initState() {
    super.initState();
    _controller.addListener(_onControllerChanged);
    _controller.init();
  }

  @override
  void dispose() {
    _controller.removeListener(_onControllerChanged);
    _controller.dispose();
    super.dispose();
  }

  void _onControllerChanged() {
    if (!mounted) return;
    setState(() {});

    final req = _controller.incomingRequest;
    if (req != null && !_dialogShowing) {
      _dialogShowing = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        showDialog<void>(
          context: context,
          barrierDismissible: false,
          builder: (ctx) => AlertDialog(
            icon: Icon(
              req.from.platform == 'windows'
                  ? Icons.laptop_windows_rounded
                  : Icons.phone_android_rounded,
              size: 36,
            ),
            title: Text('${req.from.name} wants to connect'),
            content: Text(
              'Mode: ${req.from.modeLabel}\n\nAccept to unlock file, image, and video sharing between both devices.',
            ),
            actions: [
              TextButton(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  _controller.respondIncoming(false);
                },
                child: const Text('Decline'),
              ),
              FilledButton(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  _controller.respondIncoming(true);
                },
                child: const Text('Accept & Connect'),
              ),
            ],
          ),
        ).whenComplete(() => _dialogShowing = false);
      });
    }
  }

  Future<void> _showRenameDialog() async {
    final textCtrl = TextEditingController(text: _controller.deviceName);
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Your Device Name'),
        content: TextField(
          controller: textCtrl,
          autofocus: true,
          maxLength: 32,
          decoration: const InputDecoration(
            border: OutlineInputBorder(),
            hintText: 'e.g. My Phone or Work Laptop',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              _controller.setDeviceName(textCtrl.text);
              Navigator.of(ctx).pop();
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
    textCtrl.dispose();
  }

  Future<void> _showConnectIpDialog() async {
    final ipCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Connect by IP Address'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Enter the IP shown on the other device (useful if your Wi-Fi router blocks automatic discovery):',
              style: TextStyle(fontSize: 13),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: ipCtrl,
              autofocus: true,
              decoration: const InputDecoration(
                border: OutlineInputBorder(),
                hintText: '192.168.1.42',
                labelText: 'Device IP',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              final ip = ipCtrl.text.trim();
              Navigator.of(ctx).pop();
              if (ip.isNotEmpty) _controller.connectByIp(ip);
            },
            child: const Text('Connect'),
          ),
        ],
      ),
    );
    ipCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final devices = _controller.discoveredDevices;
    final paired = _controller.pairedDevice;

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: cs.primary,
                borderRadius: BorderRadius.circular(9),
              ),
              child: const Icon(
                Icons.arrow_upward_rounded,
                color: Colors.white,
                size: 20,
              ),
            ),
            const SizedBox(width: 10),
            const Text(
              'BeamDrop',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Connect by IP',
            icon: const Icon(Icons.lan_outlined),
            onPressed: _showConnectIpDialog,
          ),
          IconButton(
            tooltip: 'Rescan nearby devices',
            icon: const Icon(Icons.radar_rounded),
            onPressed: _controller.refreshDiscovery,
          ),
          IconButton(
            tooltip: 'Rename device',
            icon: const Icon(Icons.edit_outlined),
            onPressed: _showRenameDialog,
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Device identity & auto-accept row
            Card(
              elevation: 0,
              color: cs.surfaceContainerHighest.withOpacity(0.5),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                child: Row(
                  children: [
                    Icon(Icons.devices_rounded, color: cs.primary),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _controller.deviceName,
                            style: const TextStyle(
                              fontWeight: FontWeight.w600,
                              fontSize: 15,
                            ),
                          ),
                          Text(
                            _controller.localIps.isEmpty
                                ? 'Offline Bluetooth / Wi-Fi Direct ready'
                                : 'IP: ${_controller.localIps.first}:${_controller.lanPort}',
                            style: TextStyle(
                              fontSize: 12,
                              color: cs.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Text('Auto-accept', style: TextStyle(fontSize: 12)),
                    const SizedBox(width: 6),
                    Switch(
                      value: _controller.autoAccept,
                      onChanged: _controller.setAutoAccept,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),

            // Status / Toast banner
            if (_controller.lastMessage != null) ...[
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: _controller.lastMessageIsError
                      ? cs.errorContainer
                      : cs.primaryContainer,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    Icon(
                      _controller.lastMessageIsError
                          ? Icons.error_outline
                          : Icons.info_outline,
                      size: 18,
                      color: _controller.lastMessageIsError
                          ? cs.onErrorContainer
                          : cs.onPrimaryContainer,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _controller.lastMessage!,
                        style: TextStyle(
                          fontSize: 13,
                          color: _controller.lastMessageIsError
                              ? cs.onErrorContainer
                              : cs.onPrimaryContainer,
                        ),
                      ),
                    ),
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      icon: const Icon(Icons.close, size: 16),
                      onPressed: _controller.clearMessage,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
            ],

            // Strict Pairing Gate Banner
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: paired != null
                    ? Colors.green.withOpacity(0.12)
                    : Colors.amber.withOpacity(0.14),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                  color: paired != null ? Colors.green : Colors.amber.shade700,
                  width: 1.4,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(
                        paired != null
                            ? Icons.verified_rounded
                            : Icons.lock_outline_rounded,
                        color: paired != null
                            ? Colors.green.shade700
                            : Colors.amber.shade800,
                        size: 26,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          paired != null
                              ? 'Paired with ${paired.name}'
                              : 'Connect a nearby device to send files',
                          style: const TextStyle(
                            fontSize: 16.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    paired != null
                        ? '${paired.modeLabel} · Ready to send files, images, and videos.'
                        : 'Sending is locked until paired. Android ↔ Android works offline via Bluetooth/Wi-Fi Direct. Android ↔ Windows works over Wi-Fi or Hotspot.',
                    style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      FilledButton.icon(
                        onPressed: paired != null
                            ? _controller.pickAndSendFiles
                            : null,
                        icon: const Icon(Icons.send_rounded),
                        label: const Text('Pick & Send Files'),
                      ),
                      if (paired != null)
                        OutlinedButton.icon(
                          onPressed: _controller.disconnect,
                          icon: const Icon(Icons.link_off_rounded),
                          label: const Text('Disconnect'),
                        ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Nearby Devices Section
            Row(
              children: [
                Icon(Icons.radar_rounded, size: 18, color: cs.primary),
                const SizedBox(width: 6),
                Text(
                  'Nearby Devices (${devices.length})',
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 15,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (devices.isEmpty)
              Card(
                elevation: 0,
                color: cs.surfaceContainerHighest.withOpacity(0.35),
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    children: [
                      Icon(
                        Icons.wifi_find_rounded,
                        size: 34,
                        color: cs.onSurfaceVariant,
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'Scanning for nearby devices...',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Open BeamDrop on another Android phone (offline Bluetooth/Wi-Fi Direct) or Windows PC (same Wi-Fi or mobile hotspot).',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 12.5,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              )
            else
              ...devices.map((d) {
                final isPaired = paired?.id == d.id;
                final isPending = _controller.pendingDeviceId == d.id;
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: isPaired
                          ? Colors.green
                          : cs.primaryContainer,
                      foregroundColor: isPaired
                          ? Colors.white
                          : cs.onPrimaryContainer,
                      child: Icon(
                        d.platform == 'windows'
                            ? Icons.laptop_windows_rounded
                            : Icons.phone_android_rounded,
                      ),
                    ),
                    title: Text(
                      d.name,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(d.modeLabel),
                    trailing: isPaired
                        ? const Chip(label: Text('Connected'))
                        : FilledButton.tonal(
                            onPressed: isPending
                                ? null
                                : () => _controller.connectTo(d),
                            child: Text(isPending ? 'Waiting...' : 'Connect'),
                          ),
                  ),
                );
              }),

            // Active & Recent Transfers
            if (_controller.transfers.isNotEmpty) ...[
              const SizedBox(height: 20),
              const Text(
                'Transfers',
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
              ),
              const SizedBox(height: 8),
              ..._controller.transfers.take(10).map((t) {
                final dir = t.direction == TransferDirection.send
                    ? 'Sending'
                    : 'Receiving';
                final label = t.status == TransferStatus.completed
                    ? '${t.direction == TransferDirection.send ? 'Sent' : 'Received'} · ${formatBytes(t.totalBytes)}'
                    : t.status == TransferStatus.failed
                        ? 'Failed: ${t.error ?? 'Error'}'
                        : '$dir ${(t.progress * 100).round()}% · ${formatBytes(t.transferredBytes)} / ${formatBytes(t.totalBytes)}';
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                t.fileName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                            Text(
                              label,
                              style: TextStyle(
                                fontSize: 12,
                                color: cs.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        LinearProgressIndicator(
                          value: t.status == TransferStatus.completed
                              ? 1
                              : t.progress,
                          color: t.status == TransferStatus.completed
                              ? Colors.green
                              : (t.status == TransferStatus.failed
                                  ? cs.error
                                  : cs.primary),
                        ),
                      ],
                    ),
                  ),
                );
              }),
            ],

            // Received Files
            if (_controller.receivedFiles.isNotEmpty) ...[
              const SizedBox(height: 20),
              Text(
                'Received Files (${_controller.receivedFiles.length})',
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 15,
                ),
              ),
              const SizedBox(height: 8),
              ..._controller.receivedFiles.map((f) {
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: const Icon(Icons.insert_drive_file_rounded),
                    title: Text(
                      f.fileName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    subtitle: Text(
                      '${formatBytes(f.sizeBytes)} · from ${f.fromName}\n${f.savedPath}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 11.5),
                    ),
                    isThreeLine: true,
                  ),
                );
              }),
            ],
          ],
        ),
      ),
    );
  }
}
