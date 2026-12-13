"""Render original, exercise-specific schematic demonstrations (no external art).

Requires Pillow. Coordinates represent movement phases, not a pose-recognition
model. The plank illustrates an isometric hold; it must never look like reps.
Outputs are reproducible GIFs plus first-frame thumbnails for Expo and the API.
"""
from pathlib import Path
import json
import math
import shutil
import textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets' / 'exercise-demos'
THUMBNAILS = ASSETS / 'thumbnails'
PUBLIC = ROOT / 'apps' / 'api' / 'public' / 'exercise-demos'
CATALOG = json.loads((ROOT / 'apps/api/data/original-exercise-media.json').read_text(encoding='utf-8'))
W, H, SCALE = 420, 300, 2
BG, BODY, REAR, ACCENT, MUTED, BAND = '#101114', '#E2EBE3', '#7F9288', '#CCFF00', '#A8B5AE', '#57C9D5'
FONT_ROOT = Path('C:/Windows/Fonts')
FONTS = {size: ImageFont.truetype(str(FONT_ROOT / 'arial.ttf'), size * SCALE) for size in (11, 12, 14)}


def point(p):
    return tuple(round(v * SCALE) for v in p)


def line(draw, points, color=BODY, width=9):
    draw.line([point(p) for p in points], fill=color, width=width * SCALE, joint='curve')
    r = width / 2
    for x, y in points:
        draw.ellipse((point((x-r, y-r)), point((x+r, y+r))), fill=color)


def circle(draw, p, radius=11, color=BODY):
    x, y = p
    draw.ellipse((point((x-radius, y-radius)), point((x+radius, y+radius))), fill=color)


def text(draw, xy, label, size=12, color=MUTED, anchor=None):
    draw.text(point(xy), label, font=FONTS[size], fill=color, anchor=anchor)


def mix(a, b, u):
    return tuple(x + (y-x)*u for x, y in zip(a, b))


def side_body(draw, head, shoulder, hip, knee, ankle, elbow, wrist):
    line(draw, [hip, (knee[0]+7, knee[1]-2), (ankle[0]+9, ankle[1])], REAR, 9)
    line(draw, [shoulder, (elbow[0]+7, elbow[1]-2), (wrist[0]+7, wrist[1])], REAR, 8)
    line(draw, [shoulder, hip], BODY, 17)
    line(draw, [hip, knee, ankle], BODY, 10)
    line(draw, [shoulder, elbow, wrist], BODY, 8)
    line(draw, [ankle, (ankle[0]-13, ankle[1]+2)], BODY, 7)
    line(draw, [head, shoulder], BODY, 9)
    circle(draw, head)
    circle(draw, hip, 6, ACCENT)


def bar(draw, left, right):
    line(draw, [left, right], REAR, 5)
    for x, y in (left, right):
        draw.rounded_rectangle((point((x-5, y-12)), point((x+5, y+12))), radius=3*SCALE, fill=ACCENT)


def render(row, t):
    image = Image.new('RGB', (W*SCALE, H*SCALE), BG)
    d = ImageDraw.Draw(image)
    u = (1-math.cos(2*math.pi*t))/2
    slug = row['slug']
    title = row['name']
    text(d, (W/2, 14), title, 14, BODY, 'mt')
    text(d, (W/2, 36), 'DEMOSTRACIÓN ESQUEMÁTICA · RankingUp', 11, MUTED, 'mt')
    line(d, [(48, 242), (372, 242)], '#34453B', 2)
    phase = 'Baja con control' if t > .5 else 'Movimiento controlado'

    if slug == 'bodyweight-squat':
        pts = [mix(a,b,u) for a,b in zip(
            [(202,83),(202,111),(207,167),(210,204),(207,237),(164,135),(137,143)],
            [(169,130),(183,152),(232,190),(178,199),(207,237),(154,153),(126,154)])]
        side_body(d, *pts)

    elif slug == 'pike-push-up':
        pts = [mix(a,b,u) for a,b in zip(
            [(127,157),(150,139),(231,89),(290,172),(332,237),(121,186),(99,237)],
            [(130,216),(151,193),(226,117),(289,182),(332,237),(112,207),(99,237)])]
        side_body(d, *pts)
        circle(d, (99,237), 4, ACCENT)
        phase = 'Sin apoyar la cabeza · manos y pies estables'

    elif slug == 'underfoot-band-row':
        shoulder, hip, knee, ankle = (167,127),(252,159),(277,193),(270,237)
        elbow, wrist = mix((170,167),(218,137),u), mix((173,206),(217,165),u)
        line(d, [(270,237),wrist], BAND, 3)
        line(d, [(280,237),(wrist[0]+7,wrist[1]-2)], BAND, 2)
        side_body(d,(143,117),shoulder,hip,knee,ankle,elbow,wrist)
        line(d,[(257,239),(289,239)],BAND,3)

    elif slug == 'barbell-hip-thrust':
        # Stable bench beneath the upper back; the pelvis moves, not the bench.
        d.rounded_rectangle((point((66,150)),point((145,164))),radius=4*SCALE,fill='#4B5C52')
        line(d,[(78,165),(78,240)],REAR,5)
        line(d,[(132,165),(132,240)],REAR,5)
        hip = mix((211,210),(211,147),u)
        side_body(d,(107,132),(132,146),hip,(290,172),(290,237),(159,174),(hip[0]-5,hip[1]-3))
        bar(d,(hip[0]-36,hip[1]-6),(hip[0]+36,hip[1]-6))
        phase = 'Eleva la cadera' if t < .5 else 'Regresa con control'

    elif slug == 'heel-walkout-bridge':
        lift = min(t/.15,1) if t < .5 else min((1-t)/.15,1)
        walk = max(0,min((t-.18)/.32, (0.82-t)/.32, 1))
        # Small alternating heel steps are shown by the rear leg's offset.
        step = math.sin(walk*math.pi*6)*3
        hip = mix((182,223),(182,177),lift)
        heel = mix((237,237),(323,237),walk)
        knee = mix((232,183),(261,218),walk)
        side_body(d,(77,215),(101,225),hip,knee,(heel[0],heel[1]-max(0,step)),(130,234),(158,237))
        phase = 'Eleva la cadera' if t < .18 else 'Pasos cortos hacia fuera' if t < .5 else 'Acerca los talones' if t < .82 else 'Baja la cadera'

    elif slug == 'forearm-plank':
        side_body(d,(92,170),(118,180),(206,201),(264,217),(323,234),(110,236),(77,237))
        # Breathing indicator: body alignment stays fixed (isometric hold).
        r = 5 + 2*u
        circle(d,(170,192),r,ACCENT)
        phase = 'Mantén la postura · respira · no son repeticiones'

    elif slug == 'prone-reverse-snow-angel':
        d.rounded_rectangle((point((106,63)),point((314,238))),radius=18*SCALE,outline='#34453B',width=2*SCALE)
        shoulder, hip = (210,120),(210,179)
        line(d,[shoulder,hip],BODY,20)
        line(d,[(202,177),(194,211),(192,235)],BODY,10)
        line(d,[(218,177),(226,211),(228,235)],BODY,10)
        for side in (-1,1):
            s = (210+side*16,121)
            angle = math.pi/2-side*math.pi*u
            e = (s[0]+math.cos(angle)*30,s[1]+math.sin(angle)*30)
            w = (s[0]+math.cos(angle)*61,s[1]+math.sin(angle)*61)
            line(d,[s,e,w],BODY,8)
            circle(d,w,4,ACCENT)
        circle(d,(210,94),12)
        phase = 'Vista superior · boca abajo · brazos en arco'

    elif slug in ('standing-band-curl','self-resisted-biceps-curl','standing-barbell-press'):
        line(d,[(210,178),(188,207),(185,237)],BODY,11)
        line(d,[(210,178),(234,207),(237,237)],BODY,11)
        line(d,[(210,123),(210,180)],BODY,24)
        line(d,[(181,237),(194,239)],BODY,7)
        line(d,[(233,239),(248,239)],BODY,7)
        circle(d,(210,94),12)
        left_s, right_s = (190,125),(230,125)
        if slug == 'standing-barbell-press':
            left_e, right_e = mix((170,155),(180,100),u),mix((250,155),(240,100),u)
            left_w, right_w = mix((170,116),(180,65),u),mix((250,116),(240,65),u)
            bar(d,(137,left_w[1]),(283,right_w[1]))
        else:
            left_e, right_e = (178,163),(242,163)
            left_w, right_w = (180,205-76*u),(240,205-76*u)
            if slug == 'standing-band-curl':
                line(d,[(185,240),left_w],BAND,3)
                line(d,[(237,240),right_w],BAND,3)
                line(d,[(179,240),(244,240)],BAND,3)
            else:
                right_e = (245,149)
                # The opposing hand tracks the working forearm, not the wrist.
                right_w = mix(left_e,left_w,.65)
                right_w = (right_w[0]+8,right_w[1])
                phase = 'La mano contraria opone resistencia suave'
        line(d,[left_s,left_e,left_w],BODY,8)
        line(d,[right_s,right_e,right_w],REAR if slug=='self-resisted-biceps-curl' else BODY,8)
        circle(d,left_w,4,ACCENT)
        circle(d,right_w,4,ACCENT)
    else:
        raise ValueError(f'No authored motion for {slug}')

    text(d,(W/2,251),phase,11,ACCENT,'mt')
    lines = textwrap.wrap(row['cue'],width=66)
    for index,label in enumerate(lines[:2]):
        text(d,(W/2,270+index*13),label,11,MUTED,'mt')
    return image.resize((W,H),Image.Resampling.LANCZOS)


def main():
    ASSETS.mkdir(parents=True,exist_ok=True)
    THUMBNAILS.mkdir(parents=True,exist_ok=True)
    PUBLIC.mkdir(parents=True,exist_ok=True)
    previews=[]
    for row in CATALOG:
        frames=[render(row,index/48) for index in range(48)]
        gif=ASSETS/f"{row['slug']}.gif"
        palette=frames[0].quantize(colors=64,method=Image.Quantize.MEDIANCUT)
        indexed=[frame.quantize(palette=palette,dither=Image.Dither.NONE) for frame in frames]
        indexed[0].save(gif,save_all=True,append_images=indexed[1:],duration=90,loop=0,disposal=2,optimize=True)
        thumbnail = THUMBNAILS/f"{row['slug']}.png"
        frames[0].save(thumbnail)
        shutil.copyfile(gif, PUBLIC/gif.name)
        shutil.copyfile(thumbnail, PUBLIC/thumbnail.name)
        previews.append((row,[frames[0],frames[12],frames[24]]))
        print(f"Rendered {row['name']}: {gif.stat().st_size} bytes")
    contact=Image.new('RGB',(W*3,H*len(previews)),BG)
    for index,(_,frames) in enumerate(previews):
        for column,frame in enumerate(frames): contact.paste(frame,(W*column,H*index))
    output=ROOT/'artifacts/exercise-media-audit'
    output.mkdir(parents=True,exist_ok=True)
    contact.save(output/'original-demos-contact-sheet.png')


if __name__=='__main__': main()
