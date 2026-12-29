import 'dart:typed_data';

import '../core/models.dart';

enum GalleryAccess { full, limited, denied }

/// 앨범 하나. 사진은 최신순.
typedef Album = ({String name, List<String> ids});

/// 휴대폰 갤러리. 테스트에서는 가짜로 바꿔 끼운다.
abstract interface class Gallery {
  Future<GalleryAccess> requestAccess();

  /// 묻는 창을 띄우지 않고 지금 허용된 정도만 본다.
  Future<GalleryAccess> checkAccess();
  Future<void> openSettings();

  /// 최신순 전체 목록.
  Future<List<PhotoItem>> load();

  /// 긴 변이 [size] 정도인 JPEG. 못 읽으면 null.
  Future<Uint8List?> thumbnail(String id, int size);
  Future<int> bytesOf(String id);

  /// 동영상을 재생할 주소. 못 열면 null. [copy]면 복사본을 만들어 연다(원본을 바로 못 읽을 때).
  Future<Uri?> openVideo(String id, {bool copy = false});

  /// 다 봤다. 복사본이 있으면 지운다.
  Future<void> closeVideo();

  /// 찍은 곳(위도, 경도). 기록이 없으면 null.
  Future<(double, double)?> placeOf(String id);

  /// 시스템 확인 창을 띄우고 휴지통(최근 삭제된 항목)으로 보낸다.
  /// 실제로 갤러리에서 사라진 id만 돌려준다. 사용자가 취소하면 빈 목록.
  Future<Set<String>> trash(List<String> ids);

  /// 앱 안에서 되돌릴 수 있는지(Android만 가능).
  bool get canRestore;
  Future<Set<String>> restore(List<String> ids);

  /// 앨범을 만들면 사진 파일이 그 앨범으로 옮겨지는지(Android). iOS는 원래 자리에 두고 앨범에도 보여준다.
  bool get albumsMoveFiles;

  /// 휴대폰 갤러리에 앨범을 만들고 사진을 넣는다. 이미 만든 앨범이면 빠진 사진만 넣는다.
  /// 실제로 앨범에 들어가 있는 사진을 돌려준다. 사용자가 취소하면 빈 목록.
  Future<Set<String>> makeAlbums(List<Album> albums);
}

/// 사진 한 장에서 신호를 읽는다. 사진은 기기 밖으로 나가지 않는다.
abstract interface class Analyzer {
  Future<Signals> read(PhotoItem item);
  Future<void> close();
}
