import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:photo_manager/photo_manager.dart';

import '../core/lang.dart';
import '../core/models.dart';
import '../core/words.dart';
import 'gallery.dart';

/// 실제 갤러리. iOS는 PhotoKit, Android는 MediaStore를 쓴다.
class DeviceGallery implements Gallery {
  final _entities = <String, AssetEntity>{};

  // 휴지통으로 간 사진은 목록에서 빠지므로 되돌리기용으로 따로 들고 있는다.
  final _trashed = <String, AssetEntity>{};

  static const _permission = PermissionRequestOption(
    iosAccessLevel: IosAccessLevel.readWrite,
    androidPermission: AndroidPermission(type: RequestType.common, mediaLocation: true),
  );

  @override
  Future<GalleryAccess> requestAccess() async =>
      _access(await PhotoManager.requestPermissionExtend(requestOption: _permission));

  @override
  Future<GalleryAccess> checkAccess() async =>
      _access(await PhotoManager.getPermissionState(requestOption: _permission));

  static GalleryAccess _access(PermissionState s) => switch (s) {
    PermissionState.authorized => GalleryAccess.full,
    PermissionState.limited => GalleryAccess.limited,
    _ => GalleryAccess.denied,
  };

  @override
  Future<void> openSettings() => PhotoManager.openSetting();

  @override
  Future<List<PhotoItem>> load() async {
    final paths = await PhotoManager.getAssetPathList(
      onlyAll: true,
      type: RequestType.common,
      filterOption: FilterOptionGroup(
        orders: [const OrderOption(type: OrderOptionType.createDate, asc: false)],
      ),
    );
    final found = <String, AssetEntity>{};
    if (paths.isNotEmpty) {
      final all = paths.first;
      final total = await all.assetCountAsync;
      const page = 1000;
      for (var start = 0; start < total; start += page) {
        for (final e in await all.getAssetListRange(start: start, end: start + page)) {
          found[e.id] = e;
        }
      }
    }
    _entities
      ..clear()
      ..addAll(found);
    if (!Platform.isAndroid) return [for (final e in found.values) _toItem(e)];
    final taken = await _takenDates();
    // Android는 휴대폰에 넣은 순서로 준다. 찍은 순서로 다시 놓는다.
    return [for (final e in found.values) _toItem(e, taken[e.id])]..sort((a, b) {
      final order = b.createdAt.compareTo(a.createdAt);
      return order != 0 ? order : int.parse(b.id).compareTo(int.parse(a.id));
    });
  }

  /// 갤러리가 찍은 날짜를 모르는 사진의 날짜를 파일에서 읽는다(TakenDates.kt).
  static const _dates = MethodChannel('photo_tidy/dates');
  static Future<Map<String, int>> _takenDates() async {
    try {
      return await _dates.invokeMapMethod<String, int>('find') ?? const {};
    } on PlatformException catch (e) {
      debugPrint('찍은 날짜를 읽지 못함: $e');
      return const {};
    }
  }

  static final _shotFolder = RegExp('screenshot|스크린샷|スクリーンショット|截图|截圖|截屏|螢幕');

  static PhotoItem _toItem(AssetEntity e, [int? taken]) {
    // iOS는 PHAssetMediaSubtype.photoScreenshot(1 << 2), Android는 폴더 이름으로 안다.
    final path = (e.relativePath ?? '').toLowerCase();
    final screenshot =
        e.type == AssetType.image &&
        (Platform.isIOS ? e.subtype & 4 != 0 : _shotFolder.hasMatch(path));
    return PhotoItem(
      id: e.id,
      createdAt: taken == null ? e.createDateTime : DateTime.fromMillisecondsSinceEpoch(taken),
      modifiedAt: e.modifiedDateTime,
      width: e.width,
      height: e.height,
      isVideo: e.type == AssetType.video,
      isScreenshot: screenshot,
      isFavorite: e.isFavorite,
      duration: e.videoDuration,
    );
  }

  @override
  Future<Uint8List?> thumbnail(String id, int size) async {
    try {
      return await _entities[id]?.thumbnailDataWithSize(ThumbnailSize.square(size), quality: 90);
    } catch (_) {
      return null; // 손상된 파일이나 iCloud에서 못 받은 사진
    }
  }

  // iOS의 동영상 주소(VideoFile.swift).
  static const _video = MethodChannel('photo_tidy/video');
  File? _copied;
  Future<void> _closing = Future.value();

  @override
  Future<Uri?> openVideo(String id, {bool copy = false}) async {
    await _closing;
    if (Platform.isIOS && !copy) {
      final url = await _video.invokeMethod<String>('open', id);
      return url == null ? null : Uri.parse(url);
    }
    // 앱이 꺼지며 남은 복사본이 있으면 먼저 비운다.
    if (copy) await PhotoManager.clearFileCache();
    final url = await _entities[id]?.getMediaUrl();
    if (url == null) return null;
    final uri = Uri.parse(url);
    if (copy && uri.isScheme('file')) _copied = File.fromUri(uri);
    return uri;
  }

  @override
  Future<void> closeVideo() => _closing = () async {
    if (Platform.isIOS) await _video.invokeMethod<void>('close');
    final copied = _copied;
    _copied = null;
    if (copied != null && await copied.exists()) await copied.delete();
  }().catchError((_) {});

  @override
  Future<int> bytesOf(String id) async {
    try {
      return await _entities[id]?.fileSize ?? 0;
    } catch (_) {
      return 0;
    }
  }

  @override
  Future<(double, double)?> placeOf(String id) async {
    try {
      final at = await _entities[id]?.latlngAsync();
      // 위치를 못 잡은 사진에 0,0이 적히는 일이 있다.
      if (at == null || (at.latitude == 0 && at.longitude == 0)) return null;
      return (at.latitude, at.longitude);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<Set<String>> trash(List<String> ids) async {
    // 그사이 다른 앱에서 지운 사진이 섞이면 요청 전체가 실패하므로 먼저 거른다.
    final alive = <String>[];
    final gone = <String>{};
    for (final id in ids) {
      final e = _entities[id];
      e != null && await e.exists ? alive.add(id) : gone.add(id);
    }

    final done = <String>{...gone};
    if (Platform.isIOS) {
      if (alive.isNotEmpty) done.addAll(await PhotoManager.editor.deleteWithIds(alive));
    } else {
      // deleteWithIds는 Android에서 영구 삭제라 쓰지 않는다.
      // MediaStore는 한 번에 2,000개까지만 받는다.
      const batch = 1000;
      for (var i = 0; i < alive.length; i += batch) {
        final part = alive.sublist(i, i + batch > alive.length ? alive.length : i + batch);
        final moved = await PhotoManager.editor.android.moveToTrash([
          for (final id in part) _entities[id]!,
        ]);
        for (final id in moved) {
          _trashed[id] = _entities[id]!;
        }
        done.addAll(moved);
        if (moved.isEmpty) break; // 취소
      }
    }
    done.forEach(_entities.remove);
    return done;
  }

  @override
  bool get canRestore => Platform.isAndroid;

  @override
  Future<Set<String>> restore(List<String> ids) async {
    final targets = [for (final id in ids) ?_trashed[id]];
    if (targets.isEmpty) return {};
    final back = (await PhotoManager.editor.android.restoreFromTrash(targets)).toSet();
    back.forEach(_trashed.remove);
    return back;
  }

  static const _albums = MethodChannel('photo_tidy/albums');

  @override
  bool get albumsMoveFiles => Platform.isAndroid;

  @override
  Future<Set<String>> makeAlbums(List<Album> albums) async =>
      (await _albums.invokeListMethod<String>('make', {
        'folder': tr('나의 사진'),
        // 다른 언어로 쓰던 때 만든 폴더가 있으면 거기에 이어서 넣는다.
        'folders': ['나의 사진', ...?words['나의 사진']],
        'albums': [
          for (final a in albums)
            {
              'name': a.name,
              'ids': a.ids,
              'video': [for (final id in a.ids) _entities[id]?.type == AssetType.video],
            },
        ],
      }))?.toSet() ??
      {};
}
