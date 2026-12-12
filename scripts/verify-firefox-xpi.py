"""Compare a Mozilla-signed XPI with the Firefox ZIP built for the same release."""

import json
import sys
from zipfile import BadZipFile, ZipFile


REQUIRED_SIGNATURE_FILES = {
    "META-INF/manifest.mf",
    "META-INF/mozilla.rsa",
    "META-INF/mozilla.sf",
}
MOZILLA_SIGNATURE_FILES = REQUIRED_SIGNATURE_FILES | {
    "META-INF/cose.manifest",
    "META-INF/cose.sig",
}


def files(archive):
    names = [entry.filename for entry in archive.infolist() if not entry.is_dir()]
    if len(names) != len(set(names)):
        raise ValueError("The archive has duplicate paths.")
    return set(names)


def verify(source_zip, signed_xpi):
    with ZipFile(source_zip) as source, ZipFile(signed_xpi) as signed:
        source_files = files(source)
        signed_files = files(signed)
        if not REQUIRED_SIGNATURE_FILES <= signed_files or any(
            not signed.read(path) for path in REQUIRED_SIGNATURE_FILES
        ):
            raise ValueError("The XPI is missing Mozilla signature files.")
        if source_files != signed_files - MOZILLA_SIGNATURE_FILES:
            raise ValueError("The XPI file list differs from the built Firefox ZIP.")
        # Mozilla can reformat the manifest while signing. Compare the data.
        if json.loads(source.read("manifest.json")) != json.loads(signed.read("manifest.json")):
            raise ValueError("The XPI manifest differs from the built Firefox ZIP.")
        for path in sorted(source_files - {"manifest.json"}):
            if source.read(path) != signed.read(path):
                raise ValueError(f"The XPI differs from the built Firefox ZIP at {path}.")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: verify-firefox-xpi.py <built Firefox ZIP> <signed XPI>")
    try:
        verify(*sys.argv[1:])
    except (BadZipFile, KeyError, OSError, ValueError) as error:
        sys.exit(str(error))
    print("The XPI matches the Firefox release ZIP and contains Mozilla signature files.")
