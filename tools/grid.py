import sys
from PIL import Image
# grid.py out width cols files...
out,w,cols=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); ims=[Image.open(f).convert('RGB') for f in sys.argv[4:]]
ims=[i.resize((w,int(i.height*w/i.width)),Image.LANCZOS) for i in ims]; h=max(i.height for i in ims)
s=Image.new('RGB',(cols*(w+6),(len(ims)+cols-1)//cols*(h+6)))
for k,i in enumerate(ims): s.paste(i,(k%cols*(w+6),k//cols*(h+6)))
s.save(out)
