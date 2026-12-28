import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path_provider/path_provider.dart';

import 'core/lang.dart';
import 'core/trips.dart';
import 'data/device_analyzer.dart';
import 'data/device_gallery.dart';
import 'data/store.dart';
import 'data/tidy_model.dart';
import 'ui/app.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  lang = TidyApp.phoneLang;
  final gallery = DeviceGallery();
  final model = TidyModel(
    gallery: gallery,
    analyzer: DeviceAnalyzer(gallery),
    store: Store(await getApplicationSupportDirectory()),
    cities: () async => Cities.parse(await rootBundle.loadString('assets/cities.tsv')),
  );
  LicenseRegistry.addLicense(() async* {
    yield LicenseEntryWithLineBreaks(const [
      'Pretendard',
    ], await rootBundle.loadString('assets/fonts/LICENSE.txt'));
    yield LicenseEntryWithLineBreaks(const [
      'GeoNames',
    ], tr('도시 이름과 위치: GeoNames (geonames.org), CC BY 4.0'));
  });
  runApp(TidyApp(model: model));
  await model.start();
}
