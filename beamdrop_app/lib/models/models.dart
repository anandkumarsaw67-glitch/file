enum TransportMode {
  nearby, // Android <-> Android offline via Google Nearby Connections (BLE + Wi-Fi Direct)
  lan, // Android <-> Windows (both ways) & LAN/Hotspot Turbo TCP streaming
}

enum TransferDirection { send, receive }

enum TransferStatus { active, completed, failed }

class DiscoveredDevice {
  final String id;
  final String name;
  final String platform; // 'android' | 'windows' | 'other'
  final TransportMode mode;
  final String? host;
  final int? port;
  final int? turboPort;
  final DateTime lastSeen;

  const DiscoveredDevice({
    required this.id,
    required this.name,
    required this.platform,
    required this.mode,
    required this.lastSeen,
    this.host,
    this.port,
    this.turboPort,
  });

  String get modeLabel => mode == TransportMode.nearby
      ? 'Offline BT / Wi-Fi Direct'
      : 'Turbo Wi-Fi / Hotspot';

  DiscoveredDevice copyWith({
    String? name,
    String? platform,
    String? host,
    int? port,
    int? turboPort,
    DateTime? lastSeen,
  }) {
    return DiscoveredDevice(
      id: id,
      name: name ?? this.name,
      platform: platform ?? this.platform,
      mode: mode,
      host: host ?? this.host,
      port: port ?? this.port,
      turboPort: turboPort ?? this.turboPort,
      lastSeen: lastSeen ?? this.lastSeen,
    );
  }
}

class IncomingPairRequest {
  final String requestId;
  final DiscoveredDevice from;
  final void Function(bool accept) respond;

  const IncomingPairRequest({
    required this.requestId,
    required this.from,
    required this.respond,
  });
}

class TransferItem {
  final String id;
  final String fileName;
  final int totalBytes;
  final int transferredBytes;
  final double speedBytesPerSec;
  final TransferDirection direction;
  final TransportMode mode;
  final TransferStatus status;
  final String? error;

  const TransferItem({
    required this.id,
    required this.fileName,
    required this.totalBytes,
    required this.transferredBytes,
    required this.direction,
    required this.mode,
    required this.status,
    this.speedBytesPerSec = 0,
    this.error,
  });

  double get progress =>
      totalBytes > 0 ? (transferredBytes / totalBytes).clamp(0.0, 1.0) : 0.0;

  String get etaLabel {
    if (status != TransferStatus.active || speedBytesPerSec <= 1024) return '';
    final remaining = totalBytes - transferredBytes;
    if (remaining <= 0) return '';
    final secs = (remaining / speedBytesPerSec).ceil();
    if (secs < 60) return '${secs}s left';
    final mins = secs ~/ 60;
    final rem = secs % 60;
    return '${mins}m ${rem}s left';
  }

  TransferItem copyWith({
    int? transferredBytes,
    int? totalBytes,
    double? speedBytesPerSec,
    TransferStatus? status,
    String? error,
  }) {
    return TransferItem(
      id: id,
      fileName: fileName,
      totalBytes: totalBytes ?? this.totalBytes,
      transferredBytes: transferredBytes ?? this.transferredBytes,
      speedBytesPerSec: speedBytesPerSec ?? this.speedBytesPerSec,
      direction: direction,
      mode: mode,
      status: status ?? this.status,
      error: error ?? this.error,
    );
  }
}

class ReceivedFileItem {
  final String id;
  final String fileName;
  final String savedPath;
  final int sizeBytes;
  final String fromName;
  final TransportMode mode;
  final DateTime receivedAt;

  const ReceivedFileItem({
    required this.id,
    required this.fileName,
    required this.savedPath,
    required this.sizeBytes,
    required this.fromName,
    required this.mode,
    required this.receivedAt,
  });
}

String formatBytes(int bytes) {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  var value = bytes.toDouble();
  var idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  final decimals = value >= 10 || idx == 0 ? 0 : 1;
  return '${value.toStringAsFixed(decimals)} ${units[idx]}';
}

String formatSpeed(double bytesPerSec) {
  if (bytesPerSec <= 0) return '';
  return '${formatBytes(bytesPerSec.round())}/s';
}

String classifyFileExt(String fileName) {
  final dot = fileName.lastIndexOf('.');
  final ext = dot >= 0 ? fileName.substring(dot + 1).toLowerCase() : '';
  const images = {'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic', 'svg'};
  const videos = {'mp4', 'mkv', 'mov', 'avi', 'webm', 'm4v'};
  const audio = {'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'};
  const docs = {'pdf', 'doc', 'docx', 'txt', 'md', 'ppt', 'pptx', 'xls', 'xlsx', 'csv'};
  const archives = {'zip', 'rar', '7z', 'tar', 'gz'};
  if (images.contains(ext)) return 'image';
  if (videos.contains(ext)) return 'video';
  if (audio.contains(ext)) return 'audio';
  if (docs.contains(ext)) return 'document';
  if (archives.contains(ext)) return 'archive';
  return 'other';
}
