import sys,glob
from PIL import Image,ImageDraw,ImageFont
# reel.py OUTDIR FPS SECONDS dir:fps:label ...   -> 4 x 2 grid frames
out,fps,sec=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]); import os; os.makedirs(out,exist_ok=True)
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22); cl=[]
for a in sys.argv[4:]:
    d,r,l=a.split(':'); cl.append((sorted(glob.glob(d+'/*.jpg')),int(r),l))
w,h,t=360,540,34
for i in range(int(fps*sec)):
    im=Image.new('RGB',(w*4,(h+t)*2),'#15171c'); g=ImageDraw.Draw(im)
    for k,(fs,r,l) in enumerate(cl):
        x,y=k%4*w,k//4*(h+t); im.paste(Image.open(fs[min(len(fs)-1,i*r//fps)]).resize((w-6,h),Image.LANCZOS),(x+3,y+t)); g.text((x+10,y+5),l,font=f,fill='#fff')
    im.save(f'{out}/{i:04d}.jpg',quality=93)
