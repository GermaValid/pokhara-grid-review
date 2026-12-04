"""Extract original section 7 charts from the shared Google Docs report."""
import base64
import io
import re
import urllib.request
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

DOC_ID = "1e8O9Kpa2f6vgsnUTeINQpaWtAIYDyMYqdSW15c4Y3oU"
URL = f"https://docs.google.com/document/d/{DOC_ID}/export?format=html"
DEST = Path("dist/images/report7")


class ChartParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.last_image = None
        self.in_paragraph = False
        self.paragraph = []
        self.charts = {}

    def handle_starttag(self, tag, attrs):
        if tag == "p":
            self.in_paragraph = True
            self.paragraph = []
        elif tag == "img":
            self.last_image = dict(attrs).get("src")

    def handle_data(self, value):
        if self.in_paragraph:
            self.paragraph.append(value)

    def handle_endtag(self, tag):
        if tag == "p" and self.in_paragraph:
            match = re.search(r"График\s+7\.(\d+)\.", "".join(self.paragraph))
            if match and 1 <= int(match.group(1)) <= 18:
                self.charts[int(match.group(1))] = self.last_image
            self.in_paragraph = False


def fetch_report():
    req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as response:
        payload = response.read()
    if zipfile.is_zipfile(io.BytesIO(payload)):
        archive = zipfile.ZipFile(io.BytesIO(payload))
        html_names = [name for name in archive.namelist() if name.lower().endswith(".html")]
        if not html_names:
            raise ValueError("Google Docs HTML archive is missing the HTML page")
        name = html_names[0]
        return archive.read(name).decode("utf-8-sig"), archive, name
    return payload.decode("utf-8-sig"), None, None


def extract_image(src, archive, html_path):
    if src.startswith("data:image/"):
        return base64.b64decode(src.split(",", 1)[1])
    if archive:
        from posixpath import normpath, dirname, join
        name = normpath(join(dirname(html_path), unquote(src).split("?", 1)[0]))
        return archive.read(name)
    raise ValueError("Unexpected external image URL in Google Docs HTML")


def main():
    markup, archive, html_path = fetch_report()
    parsed = ChartParser()
    parsed.feed(markup)
    missing = set(range(1, 19)) - parsed.charts.keys()
    if missing:
        raise ValueError(f"Missing graphs: {sorted(missing)}")
    DEST.mkdir(parents=True, exist_ok=True)
    for number in range(1, 19):
        data = extract_image(parsed.charts[number], archive, html_path)
        extension = "jpg" if number >= 15 else "png"
        signature_ok = data.startswith(b"\xff\xd8") if extension == "jpg" else data.startswith(b"\x89PNG\r\n\x1a\n")
        if not signature_ok:
            raise ValueError(f"Graph 7.{number} is not a {extension.upper()} image")
        (DEST / f"graph-7-{number}.{extension}").write_bytes(data)
    print("Extracted 18 original charts from section 7")


if __name__ == "__main__":
    main()
