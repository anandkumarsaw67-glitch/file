import 'dart:math' as math;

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
    const indigo = Color(0xFF4F46E5);
    return MaterialApp(
      title: 'BeamDrop Turbo',
      debugShowCheckedModeBanner: false,
      themeMode: ThemeMode.system,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: indigo,
          brightness: Brightness.light,
        ),
        scaffoldBackgroundColor: const Color(0xFFF3F5FC),
      ),
      darkTheme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF6366F1),
          brightness: Brightness.dark,
        ),
        scaffoldBackgroundColor: const Color(0xFF0A0D16),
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
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
            icon: Container(
              width: 58,
              height: 58,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: req.from.platform == 'windows'
                      ? const [Color(0xFF0EA5E9), Color(0xFF4F46E5)]
                      : const [Color(0xFF10B981), Color(0xFF06B6D4)],
                ),
                borderRadius: BorderRadius.circular(18),
              ),
              child: Icon(
                req.from.platform == 'windows'
                    ? Icons.laptop_windows_rounded
                    : Icons.phone_android_rounded,
                size: 32,
                color: Colors.white,
              ),
            ),
            title: Text(
              '${req.from.name} wants to connect',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            content: Text(
              'Mode: ${req.from.modeLabel}\n\nAccept to unlock Turbo file, image & video sharing between both devices.',
              textAlign: TextAlign.center,
            ),
            actionsAlignment: MainAxisAlignment.center,
            actions: [
              OutlinedButton(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  _controller.respondIncoming(false);
                },
                child: const Text('Decline'),
              ),
              FilledButton.icon(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  _controller.respondIncoming(true);
                },
                icon: const Icon(Icons.bolt_rounded, size: 18),
                label: const Text('Accept & Connect'),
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
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text('Your Device Name'),
        content: TextField(
          controller: textCtrl,
          autofocus: true,
          maxLength: 32,
          decoration: InputDecoration(
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
            hintText: 'e.g. My Phone or Work Laptop',
            prefixIcon: const Icon(Icons.devices_rounded),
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
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text('Connect by IP Address'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Enter the IP shown on the other device (great if your router blocks automatic discovery):',
              style: TextStyle(fontSize: 13),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: ipCtrl,
              autofocus: true,
              decoration: InputDecoration(
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                hintText: '192.168.1.42',
                labelText: 'Device IP',
                prefixIcon: const Icon(Icons.lan_rounded),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton.icon(
            onPressed: () {
              final ip = ipCtrl.text.trim();
              Navigator.of(ctx).pop();
              if (ip.isNotEmpty) _controller.connectByIp(ip);
            },
            icon: const Icon(Icons.bolt_rounded, size: 18),
            label: const Text('Connect'),
          ),
        ],
      ),
    );
    ipCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final devices = _controller.discoveredDevices;
    final paired = _controller.pairedDevice;

    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 36),
          children: [
            // Vibrant Gradient Hero Header
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: paired != null
                      ? const [
                          Color(0xFF059669),
                          Color(0xFF0D9488),
                          Color(0xFF0284C7),
                        ]
                      : const [
                          Color(0xFF4F46E5),
                          Color(0xFF7C3AED),
                          Color(0xFF06B6D4),
                        ],
                ),
                borderRadius: BorderRadius.circular(26),
                boxShadow: [
                  BoxShadow(
                    color: (paired != null
                            ? const Color(0xFF10B981)
                            : const Color(0xFF6366F1))
                        .withOpacity(isDark ? 0.35 : 0.28),
                    blurRadius: 24,
                    offset: const Offset(0, 10),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(
                          color: Colors.white.withOpacity(0.22),
                          borderRadius: BorderRadius.circular(13),
                          border: Border.all(
                            color: Colors.white.withOpacity(0.32),
                          ),
                        ),
                        child: const Icon(
                          Icons.bolt_rounded,
                          color: Colors.white,
                          size: 24,
                        ),
                      ),
                      const SizedBox(width: 11),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'BeamDrop',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 21,
                                fontWeight: FontWeight.w800,
                                letterSpacing: -0.4,
                              ),
                            ),
                            Text(
                              'TURBO SHARE ENGINE',
                              style: TextStyle(
                                color: Colors.white70,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 1.4,
                              ),
                            ),
                          ],
                        ),
                      ),
                      _HeroIconBtn(
                        icon: Icons.lan_outlined,
                        tooltip: 'Connect by IP',
                        onTap: _showConnectIpDialog,
                      ),
                      const SizedBox(width: 6),
                      _HeroIconBtn(
                        icon: Icons.radar_rounded,
                        tooltip: 'Rescan',
                        onTap: _controller.refreshDiscovery,
                      ),
                      const SizedBox(width: 6),
                      _HeroIconBtn(
                        icon: Icons.edit_outlined,
                        tooltip: 'Rename',
                        onTap: _showRenameDialog,
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.16),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            children: [
                              const Icon(
                                Icons.devices_rounded,
                                color: Colors.white,
                                size: 18,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  _controller.deviceName,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13.5,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      GestureDetector(
                        onTap: () =>
                            _controller.setAutoAccept(!_controller.autoAccept),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 220),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: _controller.autoAccept
                                ? Colors.white
                                : Colors.white.withOpacity(0.16),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                _controller.autoAccept
                                    ? Icons.check_circle_rounded
                                    : Icons.radio_button_unchecked_rounded,
                                size: 16,
                                color: _controller.autoAccept
                                    ? const Color(0xFF059669)
                                    : Colors.white,
                              ),
                              const SizedBox(width: 5),
                              Text(
                                'Auto',
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                  color: _controller.autoAccept
                                      ? const Color(0xFF059669)
                                      : Colors.white,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (_controller.localIps.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Text(
                      'Direct IP: ${_controller.localIps.first}  ·  1 MB Turbo TCP Ready',
                      style: TextStyle(
                        color: Colors.white.withOpacity(0.84),
                        fontSize: 11.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Animated Radar + Pairing Gate Hero
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF131929) : Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(
                  color: paired != null
                      ? const Color(0xFF10B981).withOpacity(0.55)
                      : (isDark
                          ? Colors.white.withOpacity(0.08)
                          : const Color(0xFFE2E8F0)),
                  width: paired != null ? 1.6 : 1,
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(isDark ? 0.3 : 0.05),
                    blurRadius: 20,
                    offset: const Offset(0, 6),
                  ),
                ],
              ),
              child: Column(
                children: [
                  _AnimatedRadar(isPaired: paired != null),
                  const SizedBox(height: 14),
                  Text(
                    paired != null
                        ? 'Connected to ${paired.name}'
                        : 'Ready to Pair Nearby',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 19,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.3,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    paired != null
                        ? '${paired.modeLabel} · High-speed direct transfer unlocked!'
                        : 'Tap a nearby device below to unlock Turbo sharing. Android ↔ Android works offline via Bluetooth/Wi-Fi Direct.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12.8,
                      color: cs.onSurfaceVariant,
                      height: 1.35,
                    ),
                  ),
                  const SizedBox(height: 16),
                  AnimatedSwitcher(
                    duration: const Duration(milliseconds: 220),
                    child: paired != null
                        ? Wrap(
                            key: const ValueKey('paired-actions'),
                            alignment: WrapAlignment.center,
                            spacing: 10,
                            runSpacing: 8,
                            children: [
                              Container(
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(
                                    colors: [
                                      Color(0xFF4F46E5),
                                      Color(0xFF06B6D4),
                                    ],
                                  ),
                                  borderRadius: BorderRadius.circular(14),
                                  boxShadow: [
                                    BoxShadow(
                                      color: const Color(0xFF4F46E5)
                                          .withOpacity(0.32),
                                      blurRadius: 14,
                                      offset: const Offset(0, 5),
                                    ),
                                  ],
                                ),
                                child: FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    backgroundColor: Colors.transparent,
                                    shadowColor: Colors.transparent,
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 22,
                                      vertical: 14,
                                    ),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(14),
                                    ),
                                  ),
                                  onPressed: _controller.pickAndSendFiles,
                                  icon: const Icon(Icons.rocket_launch_rounded),
                                  label: const Text(
                                    'Send Files Now',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 14.5,
                                    ),
                                  ),
                                ),
                              ),
                              OutlinedButton.icon(
                                style: OutlinedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 18,
                                    vertical: 14,
                                  ),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                ),
                                onPressed: _controller.disconnect,
                                icon: const Icon(Icons.link_off_rounded),
                                label: const Text('Disconnect'),
                              ),
                            ],
                          )
                        : Container(
                            key: const ValueKey('locked-pill'),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF59E0B).withOpacity(0.14),
                              borderRadius: BorderRadius.circular(99),
                              border: Border.all(
                                color: const Color(0xFFF59E0B).withOpacity(0.45),
                              ),
                            ),
                            child: const Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(
                                  Icons.lock_rounded,
                                  size: 16,
                                  color: Color(0xFFD97706),
                                ),
                                SizedBox(width: 6),
                                Text(
                                  'Pair a device first to unlock sending',
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: Color(0xFFD97706),
                                  ),
                                ),
                              ],
                            ),
                          ),
                  ),
                ],
              ),
            ),

            // Status / Toast Banner
            if (_controller.lastMessage != null) ...[
              const SizedBox(height: 12),
              AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                decoration: BoxDecoration(
                  color: _controller.lastMessageIsError
                      ? const Color(0xFFEF4444).withOpacity(0.14)
                      : const Color(0xFF4F46E5).withOpacity(0.12),
                  borderRadius: BorderRadius.circular(15),
                  border: Border.all(
                    color: _controller.lastMessageIsError
                        ? const Color(0xFFEF4444).withOpacity(0.45)
                        : const Color(0xFF6366F1).withOpacity(0.35),
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      _controller.lastMessageIsError
                          ? Icons.error_outline_rounded
                          : Icons.bolt_rounded,
                      size: 19,
                      color: _controller.lastMessageIsError
                          ? const Color(0xFFDC2626)
                          : const Color(0xFF4F46E5),
                    ),
                    const SizedBox(width: 9),
                    Expanded(
                      child: Text(
                        _controller.lastMessage!,
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      icon: const Icon(Icons.close_rounded, size: 17),
                      onPressed: _controller.clearMessage,
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 22),

            // Nearby Devices List
            Row(
              children: [
                const Icon(Icons.sensors_rounded, size: 19, color: Color(0xFF6366F1)),
                const SizedBox(width: 7),
                Text(
                  'Nearby Devices (${devices.length})',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15.5,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (devices.isEmpty)
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: isDark ? const Color(0xFF131929) : Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(
                    color: isDark
                        ? Colors.white.withOpacity(0.08)
                        : const Color(0xFFE2E8F0),
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 46,
                      height: 46,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF6366F1), Color(0xFF06B6D4)],
                        ),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Icon(
                        Icons.wifi_find_rounded,
                        color: Colors.white,
                        size: 24,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Looking for devices around you...',
                            style: TextStyle(fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            'Open BeamDrop on another Android phone or Windows PC (Wi-Fi or Hotspot).',
                            style: TextStyle(
                              fontSize: 12.2,
                              color: cs.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              )
            else
              ...devices.map((d) {
                final isPaired = paired?.id == d.id;
                final isPending = _controller.pendingDeviceId == d.id;
                final isWin = d.platform == 'windows';
                return Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF131929) : Colors.white,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(
                      color: isPaired
                          ? const Color(0xFF10B981)
                          : (isDark
                              ? Colors.white.withOpacity(0.08)
                              : const Color(0xFFE2E8F0)),
                      width: isPaired ? 1.5 : 1,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(isDark ? 0.25 : 0.04),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: ListTile(
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 6,
                    ),
                    leading: Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: isWin
                              ? const [Color(0xFF0EA5E9), Color(0xFF4F46E5)]
                              : const [Color(0xFF10B981), Color(0xFF06B6D4)],
                        ),
                        borderRadius: BorderRadius.circular(15),
                      ),
                      child: Icon(
                        isWin
                            ? Icons.laptop_windows_rounded
                            : Icons.phone_android_rounded,
                        color: Colors.white,
                        size: 26,
                      ),
                    ),
                    title: Text(
                      d.name,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                      ),
                    ),
                    subtitle: Row(
                      children: [
                        Icon(
                          d.mode == TransportMode.lan
                              ? Icons.bolt_rounded
                              : Icons.bluetooth_connected_rounded,
                          size: 14,
                          color: d.mode == TransportMode.lan
                              ? const Color(0xFF06B6D4)
                              : const Color(0xFF8B5CF6),
                        ),
                        const SizedBox(width: 4),
                        Flexible(
                          child: Text(
                            d.modeLabel,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurfaceVariant,
                            ),
                          ),
                        ),
                      ],
                    ),
                    trailing: isPaired
                        ? Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFF10B981).withOpacity(0.15),
                              borderRadius: BorderRadius.circular(99),
                            ),
                            child: const Text(
                              'Paired',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF059669),
                              ),
                            ),
                          )
                        : FilledButton(
                            onPressed: isPending
                                ? null
                                : () => _controller.connectTo(d),
                            child: Text(isPending ? 'Waiting…' : 'Connect'),
                          ),
                  ),
                );
              }),

            // Live Turbo Transfers
            if (_controller.transfers.isNotEmpty) ...[
              const SizedBox(height: 22),
              const Row(
                children: [
                  Icon(Icons.speed_rounded, size: 19, color: Color(0xFF06B6D4)),
                  SizedBox(width: 7),
                  Text(
                    'Live Transfers',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              ..._controller.transfers.take(10).map((t) {
                final isDone = t.status == TransferStatus.completed;
                final isFail = t.status == TransferStatus.failed;
                final speedLabel = formatSpeed(t.speedBytesPerSec);
                final eta = t.etaLabel;
                final cat = classifyFileExt(t.fileName);
                final catColor = _categoryColor(cat);

                return Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF131929) : Colors.white,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(
                      color: isDone
                          ? const Color(0xFF10B981).withOpacity(0.45)
                          : (isFail
                              ? const Color(0xFFEF4444).withOpacity(0.45)
                              : (isDark
                                  ? Colors.white.withOpacity(0.08)
                                  : const Color(0xFFE2E8F0))),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 36,
                            height: 36,
                            decoration: BoxDecoration(
                              color: catColor.withOpacity(0.15),
                              borderRadius: BorderRadius.circular(11),
                            ),
                            child: Icon(
                              _categoryIcon(cat),
                              color: catColor,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  t.fileName,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13.5,
                                  ),
                                ),
                                Text(
                                  '${formatBytes(t.transferredBytes)} / ${formatBytes(t.totalBytes)}${eta.isNotEmpty ? ' · $eta' : ''}',
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    color: cs.onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (speedLabel.isNotEmpty && !isFail)
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 9,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: (isDone
                                        ? const Color(0xFF10B981)
                                        : const Color(0xFF06B6D4))
                                    .withOpacity(0.14),
                                borderRadius: BorderRadius.circular(99),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    isDone
                                        ? Icons.check_rounded
                                        : Icons.bolt_rounded,
                                    size: 13,
                                    color: isDone
                                        ? const Color(0xFF059669)
                                        : const Color(0xFF0891B2),
                                  ),
                                  const SizedBox(width: 3),
                                  Text(
                                    speedLabel,
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w800,
                                      color: isDone
                                          ? const Color(0xFF059669)
                                          : const Color(0xFF0891B2),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(99),
                        child: LinearProgressIndicator(
                          minHeight: 7,
                          value: isDone ? 1.0 : t.progress,
                          backgroundColor: cs.surfaceContainerHighest,
                          valueColor: AlwaysStoppedAnimation<Color>(
                            isDone
                                ? const Color(0xFF10B981)
                                : (isFail
                                    ? const Color(0xFFEF4444)
                                    : const Color(0xFF4F46E5)),
                          ),
                        ),
                      ),
                      if (isFail && t.error != null) ...[
                        const SizedBox(height: 6),
                        Text(
                          t.error!,
                          style: const TextStyle(
                            fontSize: 11.5,
                            color: Color(0xFFDC2626),
                          ),
                        ),
                      ],
                    ],
                  ),
                );
              }),
            ],

            // Received Files Gallery
            if (_controller.receivedFiles.isNotEmpty) ...[
              const SizedBox(height: 22),
              Row(
                children: [
                  const Icon(
                    Icons.folder_special_rounded,
                    size: 19,
                    color: Color(0xFFEC4899),
                  ),
                  const SizedBox(width: 7),
                  Text(
                    'Received Files (${_controller.receivedFiles.length})',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15.5,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              ..._controller.receivedFiles.map((f) {
                final cat = classifyFileExt(f.fileName);
                final color = _categoryColor(cat);
                return Container(
                  margin: const EdgeInsets.only(bottom: 9),
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF131929) : Colors.white,
                    borderRadius: BorderRadius.circular(17),
                    border: Border.all(
                      color: isDark
                          ? Colors.white.withOpacity(0.08)
                          : const Color(0xFFE2E8F0),
                    ),
                  ),
                  child: ListTile(
                    leading: Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: color.withOpacity(0.15),
                        borderRadius: BorderRadius.circular(13),
                      ),
                      child: Icon(_categoryIcon(cat), color: color, size: 22),
                    ),
                    title: Text(
                      f.fileName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w700),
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

class _HeroIconBtn extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;

  const _HeroIconBtn({
    required this.icon,
    required this.tooltip,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: Colors.white.withOpacity(0.18),
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: SizedBox(
            width: 38,
            height: 38,
            child: Icon(icon, color: Colors.white, size: 19),
          ),
        ),
      ),
    );
  }
}

class _AnimatedRadar extends StatefulWidget {
  final bool isPaired;

  const _AnimatedRadar({required this.isPaired});

  @override
  State<_AnimatedRadar> createState() => _AnimatedRadarState();
}

class _AnimatedRadarState extends State<_AnimatedRadar>
    with SingleTickerProviderStateMixin {
  late final AnimationController _anim;

  @override
  void initState() {
    super.initState();
    _anim = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2400),
    )..repeat();
  }

  @override
  void dispose() {
    _anim.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final primary =
        widget.isPaired ? const Color(0xFF10B981) : const Color(0xFF6366F1);
    final secondary =
        widget.isPaired ? const Color(0xFF06B6D4) : const Color(0xFF06B6D4);

    return SizedBox(
      width: 132,
      height: 132,
      child: AnimatedBuilder(
        animation: _anim,
        builder: (context, _) {
          return CustomPaint(
            painter: _RadarPainter(
              progress: _anim.value,
              primary: primary,
              secondary: secondary,
              isPaired: widget.isPaired,
            ),
            child: Center(
              child: Container(
                width: 58,
                height: 58,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [primary, secondary],
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: primary.withOpacity(0.45),
                      blurRadius: 18,
                      spreadRadius: 2,
                    ),
                  ],
                ),
                child: Icon(
                  widget.isPaired
                      ? Icons.verified_rounded
                      : Icons.radar_rounded,
                  color: Colors.white,
                  size: 30,
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _RadarPainter extends CustomPainter {
  final double progress;
  final Color primary;
  final Color secondary;
  final bool isPaired;

  const _RadarPainter({
    required this.progress,
    required this.primary,
    required this.secondary,
    required this.isPaired,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final maxRadius = size.width / 2;

    // 3 expanding pulse rings
    for (int i = 0; i < 3; i++) {
      final t = (progress + i / 3) % 1.0;
      final radius = 28 + (maxRadius - 28) * t;
      final opacity = (1.0 - t) * (isPaired ? 0.5 : 0.42);
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.4
        ..color = Color.lerp(primary, secondary, t)!.withOpacity(opacity);
      canvas.drawCircle(center, radius, paint);
    }

    // Smooth rotating sweep arc while scanning
    if (!isPaired) {
      final rect = Rect.fromCircle(center: center, radius: maxRadius - 4);
      final sweep = Paint()
        ..shader = SweepGradient(
          startAngle: 0,
          endAngle: math.pi * 2,
          colors: [
            primary.withOpacity(0.0),
            secondary.withOpacity(0.28),
          ],
          transform: GradientRotation(progress * math.pi * 2),
        ).createShader(rect);
      canvas.drawCircle(center, maxRadius - 4, sweep);
    }
  }

  @override
  bool shouldRepaint(covariant _RadarPainter old) =>
      old.progress != progress || old.isPaired != isPaired;
}

Color _categoryColor(String category) {
  switch (category) {
    case 'image':
      return const Color(0xFF6366F1);
    case 'video':
      return const Color(0xFFEC4899);
    case 'audio':
      return const Color(0xFF10B981);
    case 'document':
      return const Color(0xFF3B82F6);
    case 'archive':
      return const Color(0xFFF59E0B);
    default:
      return const Color(0xFF8B5CF6);
  }
}

IconData _categoryIcon(String category) {
  switch (category) {
    case 'image':
      return Icons.image_rounded;
    case 'video':
      return Icons.videocam_rounded;
    case 'audio':
      return Icons.music_note_rounded;
    case 'document':
      return Icons.description_rounded;
    case 'archive':
      return Icons.folder_zip_rounded;
    default:
      return Icons.insert_drive_file_rounded;
  }
}
