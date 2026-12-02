/**
 * Zip the files in the 'src' folder and output the artifact file with versioned filename in the 'dist' folder.
 * The version is taken from manifest.json.
 */
import gulp from 'gulp';
import gulp_zip from 'gulp-zip';
import fs from 'node:fs';
const ZipFileName = 'JumpFromEn-usToTheOtherPage';

let manifest = fs.readFileSync('src/manifest.json', 'utf-8');
const UTF8_BOM = '\u{FEFF}';
if (manifest.startsWith(UTF8_BOM)) {
	manifest = manifest.slice(UTF8_BOM.length);
}
const version = JSON.parse(manifest).version;

export default () => (
	gulp.src('src/**')
		.pipe(gulp_zip(`${ZipFileName}_v${version}.zip`))
		.pipe(gulp.dest('dist'))
);
