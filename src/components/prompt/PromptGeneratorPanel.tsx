'use client';
import { useState, useEffect, useCallback } from 'react';
import ResizablePanels from '@/components/ui/ResizablePanels';

// ─── Types ────────────────────────────────────────────────────────────────────
interface ActionItem     { id: string; ko: string; frames: number; }
interface ActionCategory { id: string; icon: string; name: string; items: ActionItem[]; }
interface FrameResult    { number: number; pose_name: string; pose_desc: string; prompt: string; }

// ─── Action Data ─────────────────────────────────── ■SYNC:ACTION_CATEGORIES■
const ACTION_CATEGORIES: ActionCategory[] = [
  {id:'basic',icon:'🧍',name:'기본 동작 Basic',items:[
    {id:'walk',ko:'걷기',frames:8},{id:'run',ko:'달리기',frames:8},
    {id:'jump',ko:'점프',frames:10},{id:'sit',ko:'앉기',frames:6},
    {id:'crouch',ko:'웅크리기',frames:6},{id:'fall',ko:'낙하',frames:8},
    {id:'idle_breath',ko:'호흡 대기',frames:4},
  ]},
  {id:'combat',icon:'⚔️',name:'큰 액션 Combat',items:[
    {id:'punch',ko:'펀치',frames:8},{id:'kick',ko:'킥',frames:8},
    {id:'weapon_swing',ko:'무기 휘두르기',frames:10},{id:'throw',ko:'던지기',frames:8},
    {id:'defend',ko:'방어',frames:6},{id:'dodge',ko:'회피',frames:8},
    {id:'roll',ko:'구르기',frames:8},{id:'jump_attack',ko:'점프 공격',frames:10},
    {id:'special_move',ko:'필살기',frames:12},
  ]},
  {id:'small',icon:'🎭',name:'작은 액션 Emote',items:[
    {id:'smile',ko:'웃음',frames:4},{id:'cry',ko:'울음',frames:6},
    {id:'surprised',ko:'놀람',frames:6},{id:'angry',ko:'분노',frames:6},
    {id:'wave',ko:'손 흔들기',frames:6},{id:'clap',ko:'박수',frames:6},
    {id:'point',ko:'손가락 가리키기',frames:6},{id:'greet',ko:'인사',frames:6},
    {id:'eat',ko:'먹기',frames:8},{id:'drink',ko:'마시기',frames:8},
    {id:'read',ko:'책 읽기',frames:8},{id:'open_door',ko:'문 열기',frames:8},
    {id:'hug',ko:'포옹',frames:8},
  ]},
  {id:'special',icon:'🧩',name:'특수 동작 Special',items:[
    {id:'victory_pose',ko:'승리 포즈',frames:8},{id:'defeat_pose',ko:'패배 포즈',frames:8},
    {id:'telescope',ko:'망원경',frames:6},{id:'map',ko:'지도 펼치기',frames:6},
    {id:'sleep',ko:'잠들기',frames:6},{id:'stretch',ko:'기지개',frames:6},
  ]},
  {id:'idle',icon:'🎞️',name:'대기 모션 Idle',items:[
    {id:'idle_blink',ko:'눈 깜빡임',frames:4},{id:'idle_sigh',ko:'한숨',frames:4},
    {id:'idle_shrug',ko:'어깨 으쓱',frames:4},{id:'idle_hair',ko:'머리카락 흔들림',frames:4},
    {id:'idle_weapon',ko:'무기 만지작',frames:6},{id:'idle_bag',ko:'가방 고쳐 메기',frames:6},
    {id:'idle_phone',ko:'폰 확인',frames:6},{id:'idle_game',ko:'폰 게임',frames:6},
  ]},
];

// ■END:ACTION_CATEGORIES■

// ─── Frame Guide Helpers ───────────────────────────── ■SYNC:FRAME_ENGINE■
function distributePhases(phases: string[], n: number): string {
  return Array.from({length:n},(_,i)=>{
    const idx=Math.min(Math.floor(i*phases.length/n),phases.length-1);
    return `Frame ${i+1}: ${phases[idx]}`;
  }).join('\n');
}

const PHASE_MAP: Record<string,string[]> = {
  jump:['neutral stand','anticipation crouch — knees bending deeply, arms down','push-off — legs extending powerfully, arms swinging up','rising — body lifting off ground','apex — highest point, body elongated, arms spread','descending — body falling, arms rising','pre-landing — legs extending down','impact — feet landing, knees absorbing shock','recovery — straightening up','return to neutral'],
  sit:['neutral stand','weight shifting back','knees bending, lowering','halfway seated','fully seated, back straight','settle/relax'],
  crouch:['neutral stand','beginning to lower','halfway crouched','fully crouched low stance','hold crouch','begin rising'],
  fall:['upright off-balance','tilting, losing control','airborne fall','impact with ground','body settling on ground','final rest'],
  idle_breath:['neutral exhale — chest normal','inhale beginning — chest slightly expanding','full inhale — chest fully expanded','exhale — chest relaxing back'],
  punch:['ready stance','windup — fist pulled back, body rotating','launch — fist shooting forward, hips rotating','mid-extension','full extension — arm straight, maximum reach','impact moment','retract beginning','return to ready stance'],
  kick:['neutral stance','weight shift to support leg','knee chamber — kicking knee raised high','extension beginning','full kick extension — leg straight at target','retract beginning','knee rechamber','foot down, return stance'],
  weapon_swing:['ready stance — weapon raised','wind up — weapon pulled far back','swing initiation','mid-swing arc','impact zone — weapon at full reach','follow through','decelerate','settle','recovery','return to ready'],
  throw:['grip item','wind up — arm back, body twisted','coil — fully wound','release launch — arm snapping forward','release moment — item leaving hand','follow through','off-balance recovery','return to neutral'],
  defend:['neutral stance','alert — sensing attack','guard raise — arms coming up','full guard — arms raised, body crouched','absorb impact — body rocking back','return to guard'],
  dodge:['neutral stance','lean initiation','rapid sidestep or duck','fully dodged — extreme body lean','momentum continuing','stabilizing','return to neutral','ready stance'],
  roll:['crouch begin','forward lean into roll','tuck — body curled, head tucked','mid-roll — fully inverted','unroll beginning','feet touching ground','push up to stand','return to stance'],
  jump_attack:['neutral stance','crouch anticipation','leap — legs pushing off','rising with weapon raised','apex — weapon at peak above head','descending swing','weapon swinging down','impact landing with weapon strike','absorb impact — knees bent','recover stance'],
  special_move:['neutral stance','power gathering — body tensing','stance widening','power peak — fully charged','release initiation','energy burst launch','full power release','follow through','power dissipating','recovery pose','return to neutral','rest'],
  smile:['neutral face','slight smile beginning','full happy smile'],
  cry:['neutral face','eyes welling up','first tear','crying openly','wiping tears','settling calm'],
  surprised:['neutral','eyes widening','mouth open shock','full surprise — body recoiling','settling','return neutral'],
  angry:['neutral','brow furrowing','clenched fists, tense body','peak anger — brow furrowed, fists raised','releasing tension','return to neutral'],
  wave:['neutral arm down','arm raising','arm at shoulder height','arm fully raised','wrist wave peak left','wrist wave peak right'],
  clap:['arms apart','arms moving inward','palms almost together','clap contact','hands apart rebound','return to resting'],
  point:['neutral arm down','arm lifting','elbow at waist','arm horizontal, finger extending','full point — arm extended','return to neutral'],
  greet:['neutral stance','slight bow initiation','full bow — torso angled forward','hold bow','rise from bow','return upright'],
  eat:['neutral — food in hand','raise food toward mouth','food near lips','bite — food at mouth','chewing','swallow, lower hand','return neutral','ready for next bite'],
  drink:['neutral — cup in hand','raise cup','cup tilting toward mouth','drinking — cup at lips','swallow, cup lowering','lower cup','return neutral','satisfied expression'],
  read:['neutral — book in hands','open book','eyes scanning left page','page turn initiation','page mid-flip','eyes on right page','deeply absorbed','look up briefly'],
  open_door:['approach door','reach for handle','grip handle','turn handle','push/pull — door moving','door mid-swing','step through','door passed'],
  hug:['neutral — facing partner','arms opening wide','reaching forward','arms beginning to wrap','full embrace — arms around, close','squeeze — tightest moment','begin releasing','arms returning to sides'],
  victory_pose:['neutral','excitement building','arms shooting up','arms overhead — huge smile','peak celebration','landing/settling','fist pump','final proud pose'],
  defeat_pose:['standing neutral','stumbling, wavering','falling forward','knees hitting ground','upper body slumping','flat on ground','final defeated slump'],
  telescope:['neutral standing','pull out telescope','raise to eye level','peering through — one eye closed','scanning left','scanning right','lower telescope','return neutral'],
  map:['neutral','reaching for map','pulling out folded map','map unfolding','map fully spread open','studying — finger tracing route','folding map back','map stowed'],
  sleep:['neutral','eyes drooping','head nodding','fully asleep — eyes closed, ZZZ','deep sleep settle','peaceful sleep'],
  stretch:['neutral standing','arms starting to raise','arms reaching overhead','full stretch — body elongated','lean to one side','lean to other side'],
  idle_blink:['eyes fully open','eyes half-closing','eyes fully closed','eyes reopening'],
  idle_sigh:['neutral upright','eyes glancing down, listless','exhale — shoulders dropping','full sigh — slight slump, tired expression'],
  idle_shrug:['neutral arms at sides','hands rising — palms rotating outward','full shrug — shoulders to ears, brow raised','settling — shoulders dropping'],
  idle_hair:['hair in rest position','hair beginning to lift in breeze','hair fully caught by wind — flowing','hair settling back'],
  idle_weapon:['weapon held neutral','slight weapon lift','weapon being examined','return to hold','readjust grip','settle back to neutral'],
  idle_bag:['bag neutral position','reach for strap','adjust strap','settle strap on shoulder','smooth out bag','return to neutral'],
  idle_phone:['hands at sides','reach into pocket','pull out phone','tilt screen to see','reading screen — face lit','return phone to pocket'],
  idle_game:['phone in both hands — gaming grip','tapping screen','intense tap sequence','micro-reaction — excitement or frustration','continue playing','tapping again'],
};

function buildActionFrameGuide(actionId: string, n: number): string {
  if (actionId === 'walk') return buildWalkGuide(n);
  if (actionId === 'run')  return buildRunGuide(n);
  const phases = PHASE_MAP[actionId];
  if (!phases) return `Generate ${n} frames for "${actionId}" animation, progressing naturally from anticipation through peak action to recovery.`;
  return distributePhases(phases, n);
}

function buildWalkGuide(n: number): string {
  const base8 = [
    'Frame 1 (Right Contact): right foot strikes ground, left arm FORWARD, right arm back, body MIDDLE height',
    'Frame 2 (Right Down): weight on right foot, right knee bent, body at LOWEST point',
    'Frame 3 (Right Passing): right leg straight, left leg mid-swing bent knee, body MIDDLE',
    'Frame 4 (High Point): body at HIGHEST, left foot about to land, left arm swinging forward',
    'Frame 5 (Left Contact): LEFT foot strikes, right arm FORWARD — mirror of frame 1',
    'Frame 6 (Left Down): weight on left foot, left knee bent, body LOWEST — mirror of frame 2',
    'Frame 7 (Left Passing): left leg straight, right leg mid-swing — mirror of frame 3',
    'Frame 8 (High Point 2): body HIGHEST, right foot about to land — mirror of frame 4',
  ];
  if (n <= 2) return 'Frame 1: Right contact (foot ahead, opposite arm forward)\nFrame 2: Passing pose (legs crossing, arms neutral)';
  if (n === 3) return 'Frame 1: Right contact\nFrame 2: Passing (legs crossing)\nFrame 3: Left contact (mirror)';
  if (n === 4) return base8.slice(0,4).join('\n');
  if (n === 6) return 'Frame 1-3: right contact → down → passing. Frame 4-6: mirrors with left leg leading.';
  if (n === 8) return base8.join('\n');
  return base8.join('\n') + `\n\nFor ${n} frames: insert smooth in-between frames at every transition for greater fluidity.`;
}

function buildRunGuide(n: number): string {
  return distributePhases([
    'push-off — one foot driving hard, body leaning forward 15-20°, opposite knee driving high',
    'early airborne — both feet off, rear leg extending back, forward knee high, arms pumping',
    'float apex — fully airborne at peak, body fully stretched, arms and legs at maximum extension',
    'landing contact — lead foot striking ground, opposite arm forward, body compressing on impact',
    'push-off mirror — opposite foot driving, mirrored arm swing',
    'early airborne mirror — both feet off, opposite leg extended back',
    'float apex mirror — airborne peak, opposite arm/leg configuration',
    'landing contact mirror — opposite foot landing, absorbing impact',
  ], n);
}

// ■END:FRAME_ENGINE■

// ─── Component ────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'sprite_anthropic_key';
const PILL_FRAMES = [2, 3, 4, 6, 8, 10, 12, 16];

const DIR_OPTIONS = [
  {val:'side-right',icon:'→',label:'측면 우',sub:'Side Right'},
  {val:'side-left', icon:'←',label:'측면 좌',sub:'Side Left'},
  {val:'front',     icon:'↓',label:'정면',   sub:'Front View'},
  {val:'back',      icon:'↑',label:'후면',   sub:'Back View'},
];
const AI_OPTIONS = [
  {val:'chatgpt',   icon:'🤖',label:'ChatGPT',       sub:'GPT-4o Image'},
  {val:'nanobanana',icon:'🍌',label:'나노바나나',     sub:'Flow / Nano'},
  {val:'midjourney',icon:'🎨',label:'Midjourney',    sub:'v6'},
  {val:'ideogram',  icon:'💡',label:'Ideogram',      sub:'v2/v3'},
  {val:'sd',        icon:'⚙️',label:'Stable Diffusion',sub:'태그형',wide:true},
];

export default function PromptGeneratorPanel() {
  const [selDir,    setSelDir]    = useState('side-right');
  const [selFrames, setSelFrames] = useState(8);
  const [selAI,     setSelAI]     = useState('chatgpt');
  const [selAction, setSelAction] = useState('walk');

  const [imageBase64,  setImageBase64]  = useState<string|null>(null);
  const [imageMime,    setImageMime]    = useState('image/png');
  const [previewUrl,   setPreviewUrl]   = useState('');
  const [charDesc,     setCharDesc]     = useState('');

  const [apiKey,       setApiKey]       = useState('');
  const [apiKeyInput,  setApiKeyInput]  = useState('');
  const [apiKeyVisible,setApiKeyVisible]= useState(false);

  const [openCats,     setOpenCats]     = useState<Record<string,boolean>>({basic:true});
  const [showCustom,   setShowCustom]   = useState(false);
  const [customFrames, setCustomFrames] = useState(10);

  const [frames,       setFrames]       = useState<FrameResult[]>([]);
  const [status,       setStatus]       = useState<'empty'|'loading'|'result'|'error'>('empty');
  const [errorMsg,     setErrorMsg]     = useState('');
  const [analyzeMsg,   setAnalyzeMsg]   = useState('');
  const [analyzeMsgType,setAnalyzeMsgType] = useState<'info'|'ok'|'err'>('info');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnalyzing,  setIsAnalyzing]  = useState(false);
  const [copiedIdx,    setCopiedIdx]    = useState<number|null>(null);
  const [copiedAll,    setCopiedAll]    = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setApiKey(saved);
  }, []);

  const getHeaders = () => {
    if (!apiKey) throw new Error('API 키를 입력하고 저장해주세요');
    return {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    } as Record<string,string>;
  };

  const saveApiKey = () => {
    const k = apiKeyInput.trim();
    if (!k) return;
    if (!k.startsWith('sk-ant-')) { alert('올바른 Anthropic API 키 형식이 아닙니다.\n(sk-ant-... 로 시작해야 합니다)'); return; }
    localStorage.setItem(STORAGE_KEY, k);
    setApiKey(k);
    setApiKeyInput('');
  };

  const clearApiKey = () => { localStorage.removeItem(STORAGE_KEY); setApiKey(''); };

  const loadFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    setImageMime(file.type);
    const reader = new FileReader();
    reader.onload = e => {
      const src = e.target?.result as string;
      setPreviewUrl(src);
      setImageBase64(src.split(',')[1]);
      setAnalyzeMsg('이미지 로드 완료. AI 분석으로 캐릭터 설명을 자동 입력할 수 있습니다.');
      setAnalyzeMsgType('info');
    };
    reader.readAsDataURL(file);
  }, []);

  const analyzeImage = async () => {
    if (!imageBase64) return;
    setIsAnalyzing(true);
    setAnalyzeMsg('Claude가 캐릭터를 분석하고 있습니다...');
    setAnalyzeMsgType('info');
    try {
      const res  = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', headers: getHeaders(),
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514', max_tokens: 400,
          messages: [{role:'user',content:[
            {type:'image',source:{type:'base64',media_type:imageMime,data:imageBase64}},
            {type:'text',text:'Analyze this character image and write a concise English description for AI image generation prompts. Include: character type, body proportions, fur/skin color, clothing details, facial features, art style. Max 3 sentences. Output the description only.'},
          ]}],
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error.message);
      const desc = data.content.filter((b:any) => b.type==='text').map((b:any) => b.text).join('');
      setCharDesc(desc.trim());
      setAnalyzeMsg('✓ 분석 완료! 설명이 자동 입력되었습니다.');
      setAnalyzeMsgType('ok');
    } catch (err:any) {
      setAnalyzeMsg('분석 실패: ' + err.message);
      setAnalyzeMsgType('err');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const selectAction = (item: ActionItem) => {
    setSelAction(item.id);
    if (PILL_FRAMES.includes(item.frames)) {
      setSelFrames(item.frames);
      setShowCustom(false);
    } else {
      setCustomFrames(item.frames);
      setShowCustom(true);
    }
  };

  const frameCount = showCustom ? customFrames : selFrames;

  const generate = async () => {
    if (!charDesc.trim() && !imageBase64) { alert('캐릭터 설명을 입력하거나 이미지를 업로드해주세요.'); return; }
    setIsGenerating(true);
    setStatus('loading');

    try {
      // ■SYNC:GENERATE_LOGIC■
      const dirDesc = ({
        'side-right':'strict 90-degree side profile view facing RIGHT — character back on left, face and chest pointing right',
        'side-left': 'strict 90-degree side profile view facing LEFT — character back on right, face and chest pointing left',
        'front':     'front-facing view — character faces directly toward viewer, face looking forward',
        'back':      'back view — character faces away from viewer, back fully visible, no face shown',
      } as Record<string,string>)[selDir];

      const aiStyle = ({
        chatgpt:    'ChatGPT Image Generation (GPT-4o): clear natural English, concise and precise',
        nanobanana: 'Nanobanana: tag-style, include (masterpiece)(best quality)(highly detailed)(clean lineart)(2D game sprite)',
        midjourney: 'Midjourney v6: comma-separated tags, add --ar 1:1 at end',
        ideogram:   'Ideogram v3: start with "Digital illustration of...", emphasize colors and art style',
        sd:         'Stable Diffusion: parentheses for emphasis e.g. (masterpiece:1.3), [negative: low quality, blurry]',
      } as Record<string,string>)[selAI];

      const info       = ACTION_CATEGORIES.flatMap(c=>c.items).find(a=>a.id===selAction);
      const actionKo   = info?.ko ?? selAction;
      const guide      = buildActionFrameGuide(selAction, frameCount);
      const isWalkRun  = ['walk','run'].includes(selAction);

      const sys = `You are an expert animation sprite artist and AI image prompt engineer.
Generate precise frame-specific prompts for a "${selAction}" (${actionKo}) animation.
Each prompt = ONE frame = ONE standalone character image.
Return ONLY valid JSON: {"frames":[{"number":1,"pose_name":"name","pose_desc":"한국어","prompt":"full English prompt"}]}`;

      const userMsg = `Character: ${charDesc || '(see reference image)'}
View direction: ${dirDesc}
Action: ${selAction} (${actionKo})
Total frames: ${frameCount}
Target AI: ${aiStyle}
Reference image: ${imageBase64 ? 'YES — match character design exactly' : 'NO'}
${isWalkRun ? '\nSTRICT WALK/RUN PHYSICS:\n1. OPPOSITE LIMB RULE: right leg forward = left arm forward\n2. BODY HEIGHT: lowest at weight frames, highest at float/apex\n3. TAIL swings opposite to rear leg' : ''}

Frame progression:
${guide}

Each prompt must include: full character description, exact pose for this frame, view direction, end with "transparent background, PNG, isolated character, no background, single character only", style "cute chibi game sprite style, clean illustration, 2D character".
Generate exactly ${frameCount} frames.`;
      // ■END:GENERATE_LOGIC■

      const msgContent = imageBase64
        ? [{type:'image',source:{type:'base64',media_type:imageMime,data:imageBase64}},{type:'text',text:userMsg}]
        : [{type:'text',text:userMsg}];

      const res  = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', headers: getHeaders(),
        body: JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:6000,system:sys,messages:[{role:'user',content:msgContent}]}),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error.message);
      const raw  = data.content.filter((b:any)=>b.type==='text').map((b:any)=>b.text).join('');
      const m    = raw.match(/\{[\s\S]*\}/);
      if (!m) throw new Error('JSON 파싱 실패 — 다시 시도해주세요');
      setFrames(JSON.parse(m[0]).frames);
      setStatus('result');
    } catch (err:any) {
      setErrorMsg(err.message);
      setStatus('error');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyFrame = (i: number) => {
    navigator.clipboard.writeText(frames[i].prompt).then(() => {
      setCopiedIdx(i);
      setTimeout(() => setCopiedIdx(null), 2000);
    });
  };

  const copyAll = () => {
    const txt = frames.map(f=>`=== FRAME ${f.number}: ${f.pose_name} ===\n${f.prompt}`).join('\n\n');
    navigator.clipboard.writeText(txt).then(() => {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    });
  };

  const currentInfo = ACTION_CATEGORIES.flatMap(c=>c.items).find(a=>a.id===selAction);
  const currentCat  = ACTION_CATEGORIES.find(c=>c.items.some(a=>a.id===selAction));

  return (
    <ResizablePanels
      className="bg-gray-950 text-gray-100"
      defaultWidth={320}
      sidebarClassName="overflow-y-auto flex flex-col gap-5 p-5"
      mainClassName="overflow-y-auto p-6"
      sidebarContent={<>
        {/* Image upload */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">캐릭터 레퍼런스 이미지 Reference</p>
          {!previewUrl ? (
            <div
              onDragOver={e=>e.preventDefault()}
              onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)loadFile(f);}}
              onClick={()=>document.getElementById('pg-file')?.click()}
              className="border border-dashed border-gray-700 rounded-xl p-5 text-center cursor-pointer hover:border-amber-500 hover:bg-amber-500/5 transition-all"
            >
              <input id="pg-file" type="file" accept="image/*" className="hidden"
                onChange={e=>{const f=e.target.files?.[0];if(f)loadFile(f);}} />
              <div className="text-3xl mb-2 opacity-25">🖼️</div>
              <p className="text-sm text-gray-500">이미지 드래그 앤 드롭</p>
              <p className="text-xs text-gray-700 mt-1">또는 클릭하여 선택 (PNG · JPG · WEBP)</p>
            </div>
          ) : (
            <div>
              <img src={previewUrl} alt="" className="w-full rounded-lg border border-gray-800 max-h-40 object-contain bg-black" />
              <div className="flex gap-2 mt-2">
                <button onClick={analyzeImage} disabled={isAnalyzing}
                  className="flex-1 bg-blue-950 border border-blue-700 text-blue-400 rounded-lg px-3 py-2 text-xs font-medium hover:bg-blue-900/50 disabled:opacity-50 transition-all">
                  {isAnalyzing ? '⏳ 분석 중...' : '🔍 AI 캐릭터 자동 분석'}
                </button>
                <button onClick={()=>{setPreviewUrl('');setImageBase64(null);setAnalyzeMsg('');}}
                  className="border border-gray-700 text-gray-500 rounded-lg px-3 py-2 text-xs hover:border-red-700 hover:text-red-400 transition-all">✕</button>
              </div>
              {analyzeMsg && (
                <p className={`text-xs mt-2 ${analyzeMsgType==='ok'?'text-emerald-400':analyzeMsgType==='err'?'text-red-400':'text-blue-400'}`}>
                  {analyzeMsg}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Character description */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">캐릭터 설명 Description (EN)</p>
          <textarea value={charDesc} onChange={e=>setCharDesc(e.target.value)}
            placeholder="cute chibi orange cat, blue traditional robe with gold trim, wide-brimmed hat, fluffy tail..."
            className="w-full bg-gray-900 border border-gray-800 text-gray-200 rounded-lg p-3 text-xs resize-y min-h-[80px] leading-relaxed focus:outline-none focus:border-amber-500 transition-colors placeholder:text-gray-700"
          />
        </div>

        {/* Action accordion */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">액션 선택 Action</p>
          <div className="flex flex-col gap-1">
            {ACTION_CATEGORIES.map(cat=>(
              <div key={cat.id} className="border border-gray-800 rounded-lg overflow-hidden">
                <button
                  onClick={()=>setOpenCats(prev=>({...prev,[cat.id]:!prev[cat.id]}))}
                  className="w-full flex items-center justify-between px-3 py-2.5 bg-gray-900 hover:bg-amber-500/5 transition-colors text-sm font-medium text-gray-300"
                >
                  <span className="flex items-center gap-2 text-xs">{cat.icon} {cat.name}</span>
                  <span className={`text-gray-600 text-[10px] transition-transform duration-200 ${openCats[cat.id]?'rotate-90':''}`}>▶</span>
                </button>
                {openCats[cat.id] && (
                  <div className="p-2 bg-gray-950 flex flex-wrap gap-1">
                    {cat.items.map(item=>(
                      <button key={item.id} onClick={()=>selectAction(item)}
                        className={`px-2 py-1 rounded text-[11px] border transition-all ${selAction===item.id
                          ?'border-amber-500 bg-amber-500/15 text-amber-400 font-semibold'
                          :'border-gray-800 text-gray-500 hover:border-gray-600 hover:text-gray-300'}`}>
                        {item.ko}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          {currentCat && currentInfo && (
            <div className="mt-2 flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 text-xs text-amber-400">
              {currentCat.icon} {selAction} · {currentInfo.ko} · {currentCat.name}
            </div>
          )}
        </div>

        {/* Direction */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">방향 Direction</p>
          <div className="grid grid-cols-2 gap-1.5">
            {DIR_OPTIONS.map(d=>(
              <button key={d.val} onClick={()=>setSelDir(d.val)}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition-all ${selDir===d.val
                  ?'border-amber-500 bg-amber-500/15 text-amber-400'
                  :'border-gray-800 text-gray-500 hover:border-gray-600 hover:text-gray-300'}`}>
                <span className="text-base">{d.icon}</span>
                <div><div className="text-xs font-semibold">{d.label}</div><div className="text-[10px] text-gray-600">{d.sub}</div></div>
              </button>
            ))}
          </div>
        </div>

        {/* Frame count */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">프레임 수 Frames</p>
          <div className="flex flex-wrap gap-1.5">
            {PILL_FRAMES.map(n=>(
              <button key={n} onClick={()=>{setSelFrames(n);setShowCustom(false);}}
                className={`px-3 py-1.5 rounded text-xs font-bold border transition-all ${!showCustom&&selFrames===n
                  ?'border-amber-500 bg-amber-500/15 text-amber-400'
                  :'border-gray-800 text-gray-500 hover:border-gray-600'}`}>{n}</button>
            ))}
            <button onClick={()=>setShowCustom(true)}
              className={`px-3 py-1.5 rounded text-xs border transition-all ${showCustom
                ?'border-amber-500 bg-amber-500/15 text-amber-400'
                :'border-gray-800 text-gray-500 hover:border-gray-600'}`}>직접 입력 Custom</button>
          </div>
          {showCustom && (
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-gray-600">프레임 수:</span>
              <input type="number" min={2} max={32} value={customFrames}
                onChange={e=>setCustomFrames(Math.max(2,Math.min(32,parseInt(e.target.value)||2)))}
                className="w-16 bg-gray-900 border border-gray-700 text-gray-200 rounded px-2 py-1 text-xs text-center focus:outline-none focus:border-amber-500" />
            </div>
          )}
        </div>

        {/* Target AI */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">타겟 AI 도구 AI Tool</p>
          <div className="grid grid-cols-2 gap-1.5">
            {AI_OPTIONS.map(a=>(
              <button key={a.val} onClick={()=>setSelAI(a.val)}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition-all ${'wide' in a && a.wide ? 'col-span-2':''} ${selAI===a.val
                  ?'border-amber-500 bg-amber-500/15 text-amber-400'
                  :'border-gray-800 text-gray-500 hover:border-gray-600 hover:text-gray-300'}`}>
                <span className="text-sm">{a.icon}</span>
                <div><div className="text-xs font-semibold">{a.label}</div><div className="text-[10px] text-gray-600">{a.sub}</div></div>
              </button>
            ))}
          </div>
        </div>

        {/* API Key */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">Anthropic API 키</p>
          {apiKey ? (
            <div className="flex items-center justify-between bg-emerald-950/50 border border-emerald-800/50 rounded-lg px-3 py-2.5">
              <span className="text-xs text-emerald-400 flex items-center gap-2">
                ✓ 등록됨 <span className="text-gray-600 font-mono text-[10px]">···{apiKey.slice(-4)}</span>
              </span>
              <button onClick={clearApiKey}
                className="text-[11px] text-gray-600 hover:text-red-400 border border-gray-700 hover:border-red-700 rounded px-2 py-0.5 transition-all">변경</button>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input type={apiKeyVisible?'text':'password'} value={apiKeyInput}
                  onChange={e=>setApiKeyInput(e.target.value)}
                  onKeyDown={e=>e.key==='Enter'&&saveApiKey()}
                  placeholder="sk-ant-api03-..."
                  className="flex-1 bg-gray-900 border border-gray-800 text-gray-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:border-amber-500 transition-colors placeholder:text-gray-700"
                />
                <button onClick={()=>setApiKeyVisible(v=>!v)}
                  className="border border-gray-800 text-gray-500 rounded-lg px-2.5 hover:border-gray-600 hover:text-gray-300 transition-all text-sm">
                  {apiKeyVisible?'🙈':'👁'}
                </button>
              </div>
              <button onClick={saveApiKey}
                className="w-full mt-2 border border-gray-700 text-gray-500 rounded-lg py-2 text-xs hover:border-emerald-700 hover:text-emerald-400 hover:bg-emerald-950/30 transition-all">
                저장 Save
              </button>
            </>
          )}
        </div>

        {/* Generate button */}
        <button onClick={generate} disabled={isGenerating}
          className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm disabled:bg-gray-800 disabled:text-gray-600 transition-all">
          {isGenerating ? '⏳ 생성 중...' : `✦ ${selAction} 프롬프트 생성 Generate`}
        </button>
      </>}
      mainContent={<>
        {status === 'empty' && (
          <div className="h-full flex flex-col items-center justify-center gap-4 text-gray-600">
            <div className="text-6xl opacity-20">🎞️</div>
            <p className="text-sm font-medium text-gray-500">프레임별 프롬프트가 여기에 표시됩니다</p>
            <p className="text-xs text-center text-gray-700 leading-7 max-w-xs">
              캐릭터 이미지를 업로드하거나 설명을 직접 입력하고<br/>
              액션과 옵션을 설정한 후 생성 버튼을 눌러주세요<br/>
              이미지를 첨부하면 Claude가 레퍼런스로 참고합니다
            </p>
          </div>
        )}

        {status === 'loading' && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
            {Array.from({length:Math.min(frameCount,8)}).map((_,i)=>(
              <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl p-4 h-48 overflow-hidden relative">
                <div className="h-2 bg-gray-800 rounded w-1/3 mb-3"/>
                <div className="h-2 bg-gray-800 rounded w-2/3 mb-2"/>
                <div className="h-2 bg-gray-800 rounded w-5/6 mb-2"/>
                <div className="h-2 bg-gray-800 rounded w-4/5"/>
                <div className="absolute inset-0 opacity-50"
                  style={{background:'linear-gradient(90deg,transparent,rgba(245,158,11,0.04),transparent)',animation:'slideX 1.5s infinite'}}/>
              </div>
            ))}
          </div>
        )}

        {status === 'error' && (
          <div className="bg-red-950/30 border border-red-800/40 rounded-xl p-5 text-red-400 text-sm">
            ⚠️ {errorMsg}
          </div>
        )}

        {status === 'result' && (
          <>
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-sm font-semibold text-white">
                  {currentInfo?.ko} ({selAction}) · {frames.length}프레임 생성 완료
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {({
                    'side-right':'측면 우 →','side-left':'측면 좌 ←','front':'정면 ↓','back':'후면 ↑'
                  } as Record<string,string>)[selDir]}
                  {' · '}
                  {({
                    chatgpt:'ChatGPT 이미지',nanobanana:'나노바나나',midjourney:'Midjourney',ideogram:'Ideogram',sd:'Stable Diffusion'
                  } as Record<string,string>)[selAI]}
                  {imageBase64?' · 이미지 레퍼런스 적용':''}
                </p>
              </div>
              <button onClick={copyAll}
                className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-gray-700 text-gray-400 hover:border-amber-500 hover:text-amber-400 hover:bg-amber-500/5 transition-all">
                {copiedAll?'✓ 전체 복사됨':'📋 전체 복사'}
              </button>
            </div>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
              {frames.map((f,i)=>(
                <div key={i} className="bg-gray-900 border border-gray-800 hover:border-amber-500/40 rounded-xl p-4 transition-colors">
                  <div className="flex items-start justify-between mb-3">
                    <span className="bg-amber-500/15 text-amber-400 rounded px-2 py-0.5 text-[10px] font-black tracking-wider">
                      FRAME {f.number}
                    </span>
                    <button onClick={()=>copyFrame(i)}
                      className={`text-[11px] px-2.5 py-1 rounded border transition-all ${copiedIdx===i
                        ?'border-emerald-700 text-emerald-400 bg-emerald-950/40'
                        :'border-gray-700 text-gray-500 hover:border-emerald-700 hover:text-emerald-400'}`}>
                      {copiedIdx===i?'✓ 복사됨':'복사'}
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-white mb-1">{f.pose_name}</p>
                  <p className="text-[11px] text-gray-500 mb-3 leading-5">{f.pose_desc}</p>
                  <div className="bg-gray-950 border border-gray-800 rounded-lg p-3 text-[11px] font-mono text-blue-300 leading-6 max-h-36 overflow-y-auto break-words">
                    {f.prompt}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <style>{`@keyframes slideX{from{transform:translateX(-100%)}to{transform:translateX(100%)}}`}</style>
      </>}
    />
  );
}
