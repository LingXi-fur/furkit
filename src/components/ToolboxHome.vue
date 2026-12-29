<script setup lang="ts">
import {
  ArrowRight,
  Backpack,
  Bug,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Compass,
  Contact,
  Crop,
  Droplets,
  ExternalLink,
  Frame,
  Gift,
  Heart,
  HeartHandshake,
  Lightbulb,
  Lock,
  MessageCircle,
  MessageSquareText,
  Palette,
  Sparkles,
  SwatchBook,
  Zap,
} from 'lucide-vue-next'
import OfflinePack from './OfflinePack.vue'
import { computed, ref } from 'vue'
import type { AppView } from './AppHeader.vue'
import { GITHUB_DISCUSSIONS_URL, GITHUB_REPO_URL } from '../config/community'
import { useLocale } from '../i18n'

const emit = defineEmits<{
  navigate: [view: AppView]
  openFeedback: []
}>()

const { t } = useLocale()

type ToolRole = 'all' | 'photo' | 'suiter' | 'art' | 'maker'
const activeRole = ref<ToolRole>('all')

const roleTabs: Array<{ id: ToolRole; zh: string; en: string }> = [
  { id: 'all', zh: '🐾 全部 12 工具', en: '🐾 All 12 Tools' },
  { id: 'photo', zh: '📸 毛摄返图', en: '📸 Photographers' },
  { id: 'suiter', zh: '🦊 毛毛出展', en: '🦊 Fursuiters' },
  { id: 'art', zh: '🎨 约稿设图', en: '🎨 Artists / OC' },
  { id: 'maker', zh: '🧵 装师做毛', en: '🧵 Suit Makers' },
]

const liveTools: Array<{
  id: AppView
  code: string
  roles: Exclude<ToolRole, 'all'>[]
  icon: typeof Camera
  iconClass: string
  borderClass: string
  titleZh: string
  titleEn: string
  descZh: string
  descEn: string
}> = [
  {
    id: 'furselect',
    code: 'FurSelect',
    roles: ['photo'],
    icon: Camera,
    iconClass: 'bg-amber-500 text-white',
    borderClass: 'border-2 border-amber-400 shadow-sm',
    titleZh: '毛选片 · FurSelect',
    titleEn: 'FurSelect · Proofing & Delivery',
    descZh:
      '几百张混拍按毛毛自动视觉分组、多毛合照筛选、灯箱双图挑连拍 (C)、EXIF 真实时间、JPG+RAW 预览、兽聚捞毛寻人拼图与 Lightroom .XMP。',
    descEn:
      '4-zone visual fursuit auto-grouping, duo filter, 2-up burst compare (C), EXIF timestamps, JPG+RAW pairing, Find-Fursuiter collages & Lightroom .XMP.',
  },
  {
    id: 'furframe',
    code: 'FurFrame',
    roles: ['photo', 'art'],
    icon: Frame,
    iconClass: 'bg-indigo-600 text-white',
    borderClass: 'border border-stone-200 hover:border-indigo-400',
    titleZh: '画框防盗工坊 · FurFrame',
    titleEn: 'FurFrame · Gallery & Shield',
    descZh:
      '自动读取相机 EXIF 生成徕卡白边/暗房黑边/拍立得返图画框，支持设图全图防盗水印、轻度防AI像素扰动与批量 ZIP 导出，同时 100% 剥离 GPS 隐私元数据。',
    descEn:
      'Auto-EXIF Leica/darkroom/polaroid frames, diagonal anti-steal watermarks, subtle anti-AI perturbation, batch ZIP & 100% GPS/EXIF scrubbing.',
  },
  {
    id: 'furcomm',
    code: 'FurComm',
    roles: ['photo', 'art', 'maker'],
    icon: ClipboardList,
    iconClass: 'bg-amber-700 text-white',
    borderClass: 'border border-stone-200 hover:border-amber-500',
    titleZh: '约拍/约稿排单 · FurComm',
    titleEn: 'FurComm · Queue & Quote',
    descZh:
      '毛摄/画师/装师纯本地排单看板：一键生成隐私打码「1080px 排单进度公示长图 PNG」、智能计算加急与商用买断报价、一键复制防鸽约单确认函。',
    descEn:
      'Local commission & shoot queue tracker with 1080px privacy-masked PNG progress posters, transparent quote builder & anti-flaking terms.',
  },
  {
    id: 'furcard',
    code: 'FurCard',
    roles: ['suiter', 'photo'],
    icon: Contact,
    iconClass: 'bg-pink-600 text-white',
    borderClass: 'border border-stone-200 hover:border-pink-400',
    titleZh: '毛毛电子名片 · FurCard',
    titleEn: 'FurCard · Suiter ID & Boundaries',
    descZh:
      '专治展后返图找不到账号！30 秒生成竖版「手机锁屏返图认领卡」或横版 PVC 挂牌：含社媒矩阵、二维码、互动偏好红绿灯与一键返图认领文案。',
    descEn:
      'Create portrait phone-lockscreen photo-claim cards or landscape PVC con badges with social handles, QR code & interaction boundary tags.',
  },
  {
    id: 'furcon',
    code: 'FurCon',
    roles: ['suiter', 'photo'],
    icon: CalendarDays,
    iconClass: 'bg-cyan-600 text-white',
    borderClass: 'border border-stone-200 hover:border-cyan-400',
    titleZh: '兽聚日程与预算 · FurCon',
    titleEn: 'FurCon · Con Schedule & Budget',
    descZh:
      '极兽聚/冬兽聚/你好兽聚多日排程规划，一键导出带「✨可约拍/可抓」标记的 1080px 档期长图 PNG，内置酒店拼房 AA 与参展总预算计算器。',
    descEn:
      'Plan multi-day convention schedules, export 1080px shareable PNG timetables with open shoot slots & calculate hotel room-split budgets.',
  },
  {
    id: 'furpalette',
    code: 'FurPalette',
    roles: ['maker', 'art', 'suiter'],
    icon: SwatchBook,
    iconClass: 'bg-fuchsia-600 text-white',
    borderClass: 'border border-stone-200 hover:border-fuchsia-400',
    titleZh: '毛料色号配对 · FurPalette',
    titleEn: 'FurPalette · Faux-Fur Matcher',
    descZh:
      '上传兽设图吸色/一键提色，用 CIE Lab 感知色差精准匹配 42 种常见人造毛料色号，自动做毛装对比度体检并导出 1600px 装师采购色卡 PNG。',
    descEn:
      'Match fursona colors to 42 classic faux-fur swatches via CIE Lab ΔE, run fursuit contrast checks & export a 1600px maker swatch card.',
  },
  {
    id: 'furref',
    code: 'FurRef',
    roles: ['art', 'suiter', 'maker'],
    icon: Palette,
    iconClass: 'bg-rose-600 text-white',
    borderClass: 'border border-stone-200 hover:border-rose-400',
    titleZh: '兽设说明书 · FurRef',
    titleEn: 'FurRef · Fursona Ref Sheet',
    descZh:
      '点图精准吸色 + 一键提取主毛色板，在设图上插编号图钉标注异瞳与左右不对称提醒，导出 2400px 画师直用高清约稿说明图与纯文字约稿单。',
    descEn:
      'Click-to-sample eyedropper, auto palette extraction, numbered detail pins with asymmetry warnings, and 2400px artist-ready PNG export + text brief.',
  },
  {
    id: 'pawtalk',
    code: 'PawTalk',
    roles: ['suiter'],
    icon: MessageSquareText,
    iconClass: 'bg-sky-600 text-white',
    borderClass: 'border border-stone-200 hover:border-sky-400',
    titleZh: '毛爪大字板 · PawTalk',
    titleEn: 'PawTalk · Fursuit Billboard',
    descZh:
      '专为戴兽爪操作设计的离线超大按钮交流板：可合影、请勿摸头、太热要休息，支持中/英/日切换、语音播报、自定义短语与全屏电子兽名牌。',
    descEn:
      'Paw-friendly offline fullscreen message buttons in CN/EN/JP with speech readout, custom phrases, and digital con interaction badge.',
  },
  {
    id: 'furprint',
    code: 'FurPrint',
    roles: ['suiter', 'art'],
    icon: Gift,
    iconClass: 'bg-violet-600 text-white',
    borderClass: 'border border-stone-200 hover:border-violet-400',
    titleZh: '无料制作工坊 · FurPrint',
    titleEn: 'FurPrint · Con Freebie Studio',
    descZh:
      '免 PS 精准毫米级 A4 自动满排：58/75/44mm 圆形吧唧（含卷边出血）、90×54 名片、54×86 小卡、明信片与贴纸多图混拼，自带裁切线、50mm 实寸标尺与 300DPI/PDF 导出。',
    descEn:
      'Millimeter-accurate 300 DPI A4 imposition for round badges (with wrap bleed), calling cards, photocards & stickers with crop marks, 50mm ruler & PDF print.',
  },
  {
    id: 'furavatar',
    code: 'FurAvatar',
    roles: ['suiter', 'art'],
    icon: Crop,
    iconClass: 'bg-emerald-600 text-white',
    borderClass: 'border border-stone-200 hover:border-emerald-400',
    titleZh: '护耳头像裁剪器 · FurAvatar',
    titleEn: 'FurAvatar · Ear-Safe Cropper',
    descZh:
      '同时预览 QQ/B站正圆、微信圆角与挂件安全圈；缩小自动启用「同图虚化无缝补边」，完整保住高兽耳与龙角，一键导出 1024px 高清头像。',
    descEn:
      'Preview circle, squircle & frame-safe rings together with automatic blurred backdrop padding to save tall ears and horns.',
  },
  {
    id: 'furpack',
    code: 'FurPack',
    roles: ['suiter', 'photo'],
    icon: Backpack,
    iconClass: 'bg-orange-600 text-white',
    borderClass: 'border border-stone-200 hover:border-orange-400',
    titleZh: '出毛行李检查器 · FurPack',
    titleEn: 'FurPack · Con Packing List',
    descZh:
      '按全装/半装/一日展/跨城过夜/毛摄包/毛保包自动生成打勾清单，出发前检查毛爪、风扇、排梳、消毒喷雾与电池，支持自定义与文字导出。',
    descEn:
      'Smart packing checklists for fullsuit/partial, overnight cons, photography & handler kits with saved progress and text export.',
  },
  {
    id: 'furcare',
    code: 'FurCare',
    roles: ['suiter', 'maker'],
    icon: Droplets,
    iconClass: 'bg-teal-600 text-white',
    borderClass: 'border border-stone-200 hover:border-teal-400',
    titleZh: '兽装养护 & 毛料计算 · FurCare',
    titleEn: 'FurCare · Yardage & Care Guide',
    descZh:
      '人造毛料用量与制作成本估算（含毛流花纹损耗与余量）、海绵/3D打印兽头洗护禁忌速查，以及本地出毛保养日记（连续穿戴自动提醒清洗）。',
    descEn:
      'Faux-fur yardage & cost estimator, foam/3D-head washing do\'s & don\'ts, and local wear/wash maintenance log.',
  },
]

const filteredTools = computed(() =>
  activeRole.value === 'all'
    ? liveTools
    : liveTools.filter((tool) => tool.roles.includes(activeRole.value as Exclude<ToolRole, 'all'>)),
)

const ecosystemLinks = [
  {
    categoryZh: '✨ 同作者 Furry 开源创意姊妹项目',
    categoryEn: '✨ Sister Open-Source Furry Projects',
    items: [
      {
        name: '🎨 PawBoard · 网页版 PureRef 无限灵感板',
        url: 'https://lingxi-fur.github.io/pawboard/',
        descZh: '支持 ⌘V 直接贴图、滚轮无限缩放、镜像/灰度明度检查、点图吸色色卡与 2400px 约稿合图导出',
        descEn: 'Open-source web PureRef infinite moodboard with clipboard paste, flip/grayscale checks & 2400px PNG export',
      },
      {
        name: '🎙️ PawTuber · 毛爪桌宠 & OBS 直播挂件',
        url: 'https://lingxi-fur.github.io/pawtuber/',
        descZh: '6 物种矢量捏脸 Bongo 桌宠、鼻子可 Boop、本地麦克风声控开口、OBS 纯透明挂件与 6 表情贴纸包',
        descEn: 'Interactive 6-species Bongo fursona, boopable nose, local mic sync & transparent OBS PNGTuber overlay',
      },
      {
        name: '🃏 FurDex · 兽设 3D 镭射集换闪卡工坊',
        url: 'https://lingxi-fur.github.io/furdex/',
        descZh: '鼠标 3D 倾斜彩虹全息双面闪卡、兽设基因融合抽卡、300 DPI 63×88mm 实体闪卡 PNG 与 WebM 扫光动图录制',
        descEn: '3D holographic double-sided fursona TCG cards, gene fusion gacha, 300 DPI print PNG & WebM recorder',
      },
      {
        name: '🎵 PawBeats · 毛毛互动节奏盒子乐队',
        url: 'https://lingxi-fur.github.io/pawbeats/',
        descZh: '5 位互动 Q 版毛毛乐手、4 种五声音阶防走音、纯浏览器合成 44.1kHz 无损 WAV 铃声与免后端链接分享',
        descEn: 'Interactive furry beatbox sequencer with 5 animated band members, pentatonic scales & pure WAV export',
      },
      {
        name: '👾 PawPixel · 12kB 零依赖像素动图工坊',
        url: 'https://lingxi-fur.github.io/pawpixel/',
        descZh: '0 运行时依赖极简像素画板、真透明动态 GIF89a 表情包、一键换毛色、照片转像素与拼豆图纸导出',
        descEn: 'Zero-dependency 12 kB pixel fursona studio with native transparent GIF89a, photo-to-pixel & Perler blueprints',
      },
      {
        name: '🧬 FurSoul · 兽魂图谱测试 & 破冰转盘',
        url: 'https://lingxi-fur.github.io/fursoul/',
        descZh: '零依赖 16 型兽魂测试、双人 CP 契合度、1080p 鉴定海报导出、毛摄拍毛 Pose 霓虹转盘与兽设灵感盲盒',
        descEn: 'Zero-dependency 16-species furry quiz, dual CP compatibility, 1080p PNG posters & furcon pose spin wheel',
      },
      {
        name: '✨ PawGlow · 兽聚应援灯牌 & 声控荧光棒',
        url: 'https://lingxi-fur.github.io/pawglow/',
        descZh: '9.75 kB 零依赖！全屏 LED 滚动弹幕、发光毛爪荧光棒、本地麦克风声控节奏棒、暗场找人信标与防息屏 WakeLock',
        descEn: '9.75 kB zero-dep furcon LED marquee, glowing paw stick, local mic rave visualizer & screen WakeLock',
      },
      {
        name: '🌐 LingXi 开源总站 & 统一许愿中心',
        url: 'https://lingxi-fur.github.io/',
        descZh: '一站直达各个免费开源 Furry 网站，免登录即可生成反馈单与新功能许愿',
        descEn: 'Unified portal & feedback hub for all 8 free open-source Furry web apps',
      },
    ],
  },
  {
    categoryZh: '🗓️ 兽展日历与大型活动',
    categoryEn: '🗓️ Conventions & Calendars',
    items: [
      {
        name: 'FEC · 兽展日历',
        url: 'https://www.furrycons.cn/',
        descZh: '国内最全的兽展/兽聚时间轴与主办方名录，覆盖全国上百场活动',
        descEn: 'Comprehensive Chinese furry convention calendar & directory',
      },
      {
        name: '极兽聚 / 冬兽聚 (SFF / WFF)',
        url: 'https://www.furrychina.com/',
        descZh: '国内头部大型综合兽展与冬季酒店式兽聚官方平台',
        descEn: 'Super Furry Fusion & Winter Furry Fusion official portal',
      },
      {
        name: '你好兽聚 (Hi Furry)',
        url: 'https://www.hi-furry.cn/',
        descZh: '华南地区（广佛）五一与国庆黄金周大型兽展品牌',
        descEn: 'Major South China furry convention in Guangzhou / Foshan',
      },
    ],
  },
  {
    categoryZh: '🔍 国际兽装图库与百科社区',
    categoryEn: '🔍 Photo Databases & Community',
    items: [
      {
        name: 'FurTrack 国际兽装图库',
        url: 'https://www.furtrack.com/',
        descZh: '全球开放式兽装返图检索库，FurSelect 内置一键生成 FurTrack 规范标签',
        descEn: 'Global crowdsourced fursuit photo & tagging database',
      },
      {
        name: 'WikiFur 中文兽迷百科',
        url: 'https://zh.wikifur.com/',
        descZh: '兽圈术语、历史、国内外兽展与文化百科全书',
        descEn: 'The furry fandom encyclopedia',
      },
      {
        name: 'WildDream 创作站',
        url: 'https://www.wilddream.net/',
        descZh: '国内兽迷插画、文学与兽人控原创内容交流社区',
        descEn: 'Chinese furry art & creative writing community',
      },
    ],
  },
]
</script>

<template>
  <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-14">
    <!-- Hero Banner -->
    <section class="relative overflow-hidden rounded-3xl bg-zinc-950 text-white p-7 sm:p-12 shadow-xl">
      <div
        class="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-500/20 blur-3xl"
      />
      <div
        class="pointer-events-none absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-orange-500/15 blur-3xl"
      />

      <div class="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div class="lg:col-span-7 space-y-5">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
            <Sparkles class="w-3.5 h-3.5" />
            {{ t('FurKit v1.6 · 12 合 1 本地工具箱', 'FurKit v1.6 · 12 local tools') }}
          </div>

          <h1 class="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.14]">
            FurKit · {{ t('毛毛工具箱', 'Furry Toolbox') }}
          </h1>

          <p class="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
            {{
              t(
                '为 Furry 兽圈打造的本地优先 12 合 1 开源工具箱：毛选片、画框防盗、约稿排单、电子名片、兽聚日程、兽设毛料色号配对、兽设说明书、毛爪大字板、无料拼版、护耳头像、出毛清单与兽装养护全上线！100% 浏览器本地运行，零上传保护隐私。',
                'A complete local-first 12-in-1 open-source toolbox for the furry community: fursuit proofing, photo frames, commission queues, suiter ID cards, con schedules, faux-fur swatch matching, ref sheets, freebies & suit care.',
              )
            }}
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              class="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm sm:text-base shadow-lg shadow-amber-500/20 transition cursor-pointer"
              @click="emit('navigate', 'furselect')"
            >
              <Camera class="w-5 h-5" />
              {{ t('打开毛选片 FurSelect', 'Launch FurSelect') }}
              <ArrowRight class="w-4 h-4" />
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-sm transition cursor-pointer"
              @click="emit('navigate', 'furref')"
            >
              🎨 {{ t('做兽设说明书', 'Build Ref Sheet') }}
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 font-bold text-sm transition cursor-pointer"
              @click="emit('navigate', 'furprint')"
            >
              🎁 {{ t('无料 A4 拼版', 'Print Freebies') }}
            </button>
          </div>

          <OfflinePack />

          <div class="grid grid-cols-3 gap-3 pt-3 max-w-lg text-xs text-zinc-400">
            <div class="flex items-center gap-1.5">
              <Lock class="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{{ t('100% 本地零上传', 'Zero Uploads') }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Zap class="w-4 h-4 text-amber-400 shrink-0" />
              <span>{{ t('支持离线包', 'Offline pack') }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Heart class="w-4 h-4 text-rose-400 shrink-0" />
              <span>{{ t('MIT 开源共建', 'MIT Open Source') }}</span>
            </div>
          </div>
        </div>

        <!-- Flagship Quick Highlights -->
        <div class="lg:col-span-5">
          <div class="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between">
              <span class="inline-flex items-center gap-2 text-sm font-bold text-white">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                🐾 {{ t('12 大工具覆盖毛摄 / 出展 / 约稿 / 做毛全场景', '12 Tools for Photo, Cons, Art & Making') }}
              </span>
              <span class="text-[11px] font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md">
                v1.4
              </span>
            </div>

            <ul class="space-y-2.5 text-xs sm:text-sm text-zinc-300">
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('毛摄全链路：4 分区自动分毛、双图并排挑连拍、捞毛拼图、RAW 预览、LR .XMP 与自动 EXIF 徕卡返图画框', 'Photographers: 4-zone auto-grouping, 2-up compare, Find-Fursuiter posters, RAW previews, .XMP & Leica frames') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>{{ t('设图与接单：防盗斜向水印 + 轻度防AI扰动 + 自动清除 GPS、排单公示长图 PNG、报价器与防鸽确认单', 'Art & Queue: anti-steal watermarks, subtle anti-AI shield, GPS scrub, PNG queue posters & booking terms') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                <span>{{ t('设卡与无料：点图吸色 + 2400px 兽设说明书、58/75mm 吧唧（含卷边出血）与名片/透卡 300 DPI A4 混拼', 'Ref & Freebies: eyedropper 2400px ref sheets, 58/75mm badges with wrap bleed & 300 DPI A4 print layouts') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>{{ t('出毛与养护：三语语音毛爪板、护耳虚化头像、出毛行李清单、人造毛料用量计算与兽装清洗保养日记', 'Fursuiting: CN/EN/JP PawTalk, ear-safe avatar cropper, packing checklist, yardage estimator & care log') }}</span>
              </li>
            </ul>

            <button
              type="button"
              class="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-amber-300 text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              @click="emit('navigate', 'furselect')"
            >
              {{ t('进入毛选片工作台（含多毛演示样例）', 'Open FurSelect Workspace (Includes Demo)') }}
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- All 12 Live Tools Grid with Role Filters -->
    <section class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 class="text-xl sm:text-2xl font-extrabold text-stone-900">
            {{ t('FurKit 全套工具箱 · 12 大工具全部已上线', 'Complete FurKit Toolbox · All 12 Live') }}
          </h2>
          <p class="text-sm text-stone-600 mt-1">
            {{
              t(
                '按身份一键筛选你最常用的工具，或按 ⌘K / Ctrl+K 全局搜索直达；无需登录，下载离线包后可断网使用。',
                'Filter by role or press ⌘K / Ctrl+K to jump straight to any tool — free forever, offline PWA!',
              )
            }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="tab in roleTabs"
            :key="tab.id"
            type="button"
            class="px-3 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer"
            :class="
              activeRole === tab.id
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-stone-600 hover:border-amber-400 hover:text-stone-900'
            "
            @click="activeRole = tab.id"
          >
            {{ t(tab.zh, tab.en) }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          v-for="tool in filteredTools"
          :key="tool.id"
          type="button"
          class="group text-left rounded-2xl bg-white p-5 hover:shadow-md transition flex flex-col justify-between cursor-pointer"
          :class="tool.borderClass"
          @click="emit('navigate', tool.id)"
        >
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <div class="w-11 h-11 rounded-xl flex items-center justify-center shadow-xs" :class="tool.iconClass">
                <component :is="tool.icon" class="w-5 h-5" />
              </div>
              <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                {{ t('立即可用', 'Ready') }}
              </span>
            </div>
            <div>
              <h3 class="text-base font-extrabold text-stone-900 group-hover:text-amber-700 transition">
                {{ t(tool.titleZh, tool.titleEn) }}
              </h3>
              <p class="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                {{ t(tool.descZh, tool.descEn) }}
              </p>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-bold text-amber-700">
            <span>{{ t('立即打开', 'Open Tool') }}</span>
            <ArrowRight class="w-4 h-4 group-hover:translate-x-1 transition" />
          </div>
        </button>
      </div>
    </section>

    <!-- Curated Furry Community & Con Ecosystem Directory -->
    <section class="space-y-5">
      <div class="flex items-center gap-2">
        <Compass class="w-5 h-5 text-amber-600" />
        <h2 class="text-xl sm:text-2xl font-extrabold text-stone-900">
          {{ t('兽圈实用生态导航', 'Furry Community & Con Directory') }}
        </h2>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div
          v-for="cat in ecosystemLinks"
          :key="cat.categoryZh"
          class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-3"
        >
          <h3 class="text-sm font-extrabold text-stone-800">
            {{ t(cat.categoryZh, cat.categoryEn) }}
          </h3>
          <div class="space-y-2">
            <a
              v-for="site in cat.items"
              :key="site.url"
              :href="site.url"
              target="_blank"
              rel="noopener noreferrer"
              class="group flex items-start justify-between gap-3 p-3 rounded-xl bg-stone-50/80 hover:bg-amber-50/70 border border-stone-200/70 hover:border-amber-300 transition"
            >
              <div class="min-w-0">
                <p class="text-sm font-bold text-stone-900 group-hover:text-amber-800 transition">
                  {{ site.name }}
                </p>
                <p class="text-xs text-stone-500 mt-0.5 leading-relaxed">
                  {{ t(site.descZh, site.descEn) }}
                </p>
              </div>
              <ExternalLink class="w-4 h-4 text-stone-400 group-hover:text-amber-600 shrink-0 mt-0.5" />
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- Open Feedback, Bug Reports & Community Wishlist Banner -->
    <section class="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-orange-50/70 border border-amber-200/80 p-6 sm:p-8 shadow-xs">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div class="lg:col-span-7 space-y-2.5">
          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
            <HeartHandshake class="w-3.5 h-3.5" />
            {{ t('开源共建 · 欢迎随时反馈问题与许愿新工具', 'Open Source · Feedback & Feature Wishlist') }}
          </div>
          <h2 class="text-xl sm:text-2xl font-extrabold text-stone-900">
            {{ t('遇到 Bug、某款相机 RAW 不兼容，或有超赞的小工具点子？', 'Found a Bug, RAW Compatibility Issue, or Have a Tool Idea?') }}
          </h2>
          <p class="text-xs sm:text-sm text-stone-600 leading-relaxed">
            {{
              t(
                '点击下方任意渠道即可直达反馈（支持自动带上当前工具与浏览器诊断信息）；没有 GitHub 账号也可以一键复制极简反馈单，直接私信或发到兽圈群聊！',
                'Use any channel below to report bugs or wish for new features (auto-fills tool & browser info), or copy a quick text template if you do not have a GitHub account.',
              )
            }}
          </p>
        </div>

        <div class="lg:col-span-5 flex flex-wrap lg:justify-end gap-2.5">
          <button
            type="button"
            class="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-zinc-950 hover:bg-amber-600 text-white text-xs sm:text-sm font-extrabold shadow-xs transition cursor-pointer"
            @click="emit('openFeedback')"
          >
            <Bug class="w-4 h-4" />
            {{ t('问题反馈 / 一键复制反馈单', 'Report Bug / Copy Template') }}
          </button>

          <a
            :href="`${GITHUB_REPO_URL}/issues/new?template=feature_request.md`"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm font-bold transition"
          >
            <Lightbulb class="w-4 h-4 text-amber-600" />
            {{ t('许愿新工具', 'Request Feature') }}
          </a>

          <a
            :href="GITHUB_DISCUSSIONS_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white hover:bg-sky-50 border border-stone-200 hover:border-sky-300 text-stone-800 text-xs sm:text-sm font-bold transition"
          >
            <MessageCircle class="w-4 h-4 text-sky-600" />
            {{ t('同好交流区 (Discussions)', 'Discussions Forum') }}
          </a>
        </div>
      </div>
    </section>
  </main>
</template>
