import numpy as np, cv2, sys
W,H=585,1266
a=np.fromfile('door.raw',np.float32).reshape(H,W,3); mask=np.fromfile('mask.raw',np.float32).reshape(H,W)
surf,emit,vol=a[...,0],a[...,1],a[...,2]; vol=cv2.GaussianBlur(vol,(0,0),2.5)
def hdr_of(exp_s,exp_v,emit_k):
    h=surf*exp_s+vol*exp_v+emit*emit_k
    return h+cv2.GaussianBlur(emit*emit_k,(0,0),3.5)*.8+cv2.GaussianBlur(emit*emit_k,(0,0),16)*1.1+cv2.GaussianBlur(h,(0,0),40)*.10
def tone(h):
    col=np.stack([h*1.0,h*.74,h*.45],-1); col=1-np.exp(-col); return col**(1/2.2)
if __name__=="__main__":
    from PIL import Image
    outs=[]
    for i,(es,ev,ek) in enumerate([(110,140,2.0),(60,80,1.8)]):
        c=tone(hdr_of(es,ev,ek)); cv2.imwrite(f's{i}.png',(c[...,::-1]*255).clip(0,255).astype(np.uint8)); outs.append(f's{i}.png')
    o=Image.new('RGB',(390*2+10,844),'#f0f')
    for i,n in enumerate(outs): o.paste(Image.open(n).resize((390,844)),(i*400,0))
    o.save('view.png')
