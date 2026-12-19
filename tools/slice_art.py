"""Split the 2x2 illustration sheets into individual PNGs.
sets.png: jeep, dragon / sunflowers, castle  (read left-to-right, top-to-bottom)
club.png: trophy, controller / heart, robot
Output is marked illustrative: replace with approved SKU photos before release."""
import sys
from pathlib import Path
from PIL import Image

src = Path(sys.argv[1]); out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
for sheet, names in (("sets", ["jeep", "dragon", "sunflowers", "castle"]),
                     ("club", ["trophy", "controller", "heart", "robot"])):
    im = Image.open(src / f"{sheet}.png").convert("RGBA")
    w, h = im.size
    for i, n in enumerate(names):
        x, y = (i % 2) * w // 2, (i // 2) * h // 2
        im.crop((x, y, x + w // 2, y + h // 2)).save(out / f"{n}.png", optimize=True)
        print("wrote", n)
