# Converts captured stage frames to 16:10 WebP posters for the home page.
import sys, os
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
for f in sorted(os.listdir(src)):
    if not f.endswith('.png'): continue
    im = Image.open(os.path.join(src, f)).convert('RGB')
    w, h = im.size; tw = min(w, int(h * 1.6)); th = int(tw / 1.6)
    l, t = (w - tw) // 2, (h - th) // 2
    im = im.crop((l, t, l + tw, t + th)).resize((960, 600), Image.LANCZOS)
    im.save(os.path.join(dst, f.replace('.png', '.webp')), 'WEBP', quality=80, method=6)
    print(f, os.path.getsize(os.path.join(dst, f.replace('.png', '.webp'))) // 1024, 'KB')
