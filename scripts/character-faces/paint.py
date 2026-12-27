# Step 2b. Paints the lists on this computer's own graphics card; nothing is uploaded.
#   python -I paint.py <Animagine XL 4.0 Opt .safetensors> <work folder>
# Needs torch, diffusers and Pillow. Loads once, then paints every moodjobs/*.json dropped in; stops when jobs/stop exists or after 40 idle minutes.
import sys, json, time, torch, pathlib, warnings, logging
warnings.filterwarnings('ignore'); logging.disable(logging.WARNING)
from diffusers import StableDiffusionXLPipeline, EulerAncestralDiscreteScheduler
model, root = sys.argv[1], pathlib.Path(sys.argv[2]); J=root/'moodjobs'; J.mkdir(exist_ok=True)
p=StableDiffusionXLPipeline.from_single_file(model, torch_dtype=torch.float16)
p.scheduler=EulerAncestralDiscreteScheduler.from_config(p.scheduler.config)
p.vae.enable_tiling(); p.set_progress_bar_config(disable=True); p.enable_model_cpu_offload()
from diffusers import StableDiffusionXLInpaintPipeline
from PIL import Image
q=StableDiffusionXLInpaintPipeline(**p.components); q.scheduler=EulerAncestralDiscreteScheduler.from_config(p.scheduler.config); q.set_progress_bar_config(disable=True); q.enable_model_cpu_offload()
Q="masterpiece, high score, great score, absurdres"
N="lowres, bad anatomy, bad hands, text, error, missing finger, extra digits, fewer digits, cropped head, worst quality, low quality, low score, bad score, average score, signature, watermark, username, blurry, child, aged down, chibi, cleavage, nsfw, multiple views, 3d, realistic"
def ids(t,s,n):
    x=t(s,add_special_tokens=False,truncation=False).input_ids; pad=t.pad_token_id
    x=[x[i:i+75] for i in range(0,max(len(x),1),75)]
    while len(x)<n: x.append([])
    return [[t.bos_token_id]+c+[t.eos_token_id]+[pad]*(75-len(c)) for c in x]
@torch.no_grad()
def enc(s,n):
    outs=[];pool=None
    p.text_encoder.to('cuda');p.text_encoder_2.to('cuda')
    for t,e in ((p.tokenizer,p.text_encoder),(p.tokenizer_2,p.text_encoder_2)):
        hs=[]
        for k,c in enumerate(ids(t,s,n)):
            o=e(torch.tensor([c],device='cuda'),output_hidden_states=True); hs.append(o.hidden_states[-2])
            if e is p.text_encoder_2 and k==0: pool=o[0]
        outs.append(torch.cat(hs,1))
    r=torch.cat(outs,-1),pool
    return r
def n(s): return max(len(ids(p.tokenizer,s,1)),len(ids(p.tokenizer_2,s,1)))
print('READY',round(torch.cuda.memory_allocated()/1e9,1),'GB',flush=True)
idle=time.time()
while time.time()-idle<2400 and not (J/'stop').exists():
    for f in sorted(J.glob('*.json')):
        out=root/f.stem; out.mkdir(exist_ok=True)
        for j in json.load(open(f)):
            t=time.time(); a=j['prompt']+", "+Q; b=N+", "+j.get('neg','')
            k=max(n(a),n(b)); (e,pe),(ne,npe)=enc(a,k),enc(b,k)
            I=root/'in'; im=q(prompt_embeds=e,pooled_prompt_embeds=pe,negative_prompt_embeds=ne,negative_pooled_prompt_embeds=npe,image=Image.open(I/(j['src']+'.png')).convert('RGB'),mask_image=Image.open(I/(j['mask']+'.png')).convert('L'),width=832,height=1024,padding_mask_crop=j.get('pad',56),strength=j['strength'],guidance_scale=j.get('cfg',6),num_inference_steps=28,generator=torch.Generator('cpu').manual_seed(j['seed'])).images[0]
            im.save(out/(j['id']+'.png')); print(f.stem,j['id'],round(time.time()-t,1),flush=True)
        f.rename(f.with_suffix('.done')); idle=time.time(); print('DONE',f.stem,flush=True)
    time.sleep(1)
