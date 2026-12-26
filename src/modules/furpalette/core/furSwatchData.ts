export type FurColorFamily =
  | 'white-cream'
  | 'grey-black'
  | 'brown-tan'
  | 'red-pink'
  | 'orange-yellow'
  | 'green-teal'
  | 'blue-purple'

export interface FauxFurSwatch {
  id: string
  hex: string
  family: FurColorFamily
  zhName: string
  enName: string
  marketRef: string
  tipZh: string
  tipEn: string
}

/**
 * Curated library of 42 classic faux-fur colors widely stocked by domestic CN suppliers
 * (长毛/兔毛/南韩绒/玫瑰绒) and international makers (Howl / BigZ Luxury Shag references).
 */
export const FAUX_FUR_SWATCHES: FauxFurSwatch[] = [
  // Whites & Creams
  { id: 'snow-white', hex: '#F7F8FA', family: 'white-cream', zhName: '雪白 / 漂白', enName: 'Snow White', marketRef: '纯白 #01 · Snow White', tipZh: '高光最亮，易显脏建议备干洗粉', tipEn: 'Brightest white; great for arctic species' },
  { id: 'milk-white', hex: '#F4EFE6', family: 'white-cream', zhName: '奶白 / 乳白', enName: 'Ivory / Milk White', marketRef: '本白/奶白 · Ivory', tipZh: '比纯白更柔和耐看，日系兽头最常用', tipEn: 'Soft warm white, popular for kemono heads' },
  { id: 'cream-beige', hex: '#EAE0CC', family: 'white-cream', zhName: '米白 / 奶油色', enName: 'Cream', marketRef: '浅米/奶油 · Cream', tipZh: '适合柴犬、白虎腹毛与暖调白毛', tipEn: 'Ideal for belly fur & warm cream coats' },
  { id: 'champagne', hex: '#DFC9A8', family: 'white-cream', zhName: '香槟浅卡其', enName: 'Champagne', marketRef: '香槟米 · Champagne', tipZh: '柔和过渡色，搭配焦糖或纯白极佳', tipEn: 'Smooth warm transition shade' },

  // Greys & Blacks
  { id: 'platinum-silver', hex: '#D3D7DC', family: 'grey-black', zhName: '银白 / 浅灰白', enName: 'Platinum Silver', marketRef: '浅银灰 · Silver', tipZh: '雪豹/灰狼最百搭的浅灰毛料', tipEn: 'Classic snow leopard & light wolf grey' },
  { id: 'ash-grey', hex: '#A5ABB3', family: 'grey-black', zhName: '烟灰 / 浅中灰', enName: 'Ash / Light Grey', marketRef: '浅灰 · Light Grey', tipZh: '哈士奇、灰狼背部经典基础色', tipEn: 'Classic husky & wolf mid-light grey' },
  { id: 'slate-grey', hex: '#6E7681', family: 'grey-black', zhName: '深灰 / 蓝灰', enName: 'Steel / Slate Grey', marketRef: '深灰 · Steel Grey', tipZh: '冷调中深灰，层次感强', tipEn: 'Cool medium-dark grey with crisp contrast' },
  { id: 'charcoal', hex: '#3D4147', family: 'grey-black', zhName: '炭黑 / 铁灰', enName: 'Charcoal', marketRef: '炭灰 · Charcoal', tipZh: '比纯黑更容易在拍照时保留毛流细节', tipEn: 'Shows fur texture better in photos than pure black' },
  { id: 'obsidian-black', hex: '#18191C', family: 'grey-black', zhName: '纯黑 / 曜石黑', enName: 'Obsidian Black', marketRef: '纯黑 #02 · Black', tipZh: '吸光强，剪毛接缝藏得最好', tipEn: 'Deep jet black; hides seams effortlessly' },

  // Browns & Tans
  { id: 'sand-tan', hex: '#D5B286', family: 'brown-tan', zhName: '浅驼 / 沙金色', enName: 'Sand / Tan', marketRef: '浅驼色 · Tan', tipZh: '柴犬、耳廓狐、金毛常用主色', tipEn: 'Great for shiba, fennec & sandy coats' },
  { id: 'caramel', hex: '#BA7E45', family: 'brown-tan', zhName: '焦糖棕 / 奶茶棕', enName: 'Caramel', marketRef: '焦糖棕 · Caramel', tipZh: '暖棕系最受欢迎，显白又温柔', tipEn: 'Warm popular fursuit brown' },
  { id: 'cinnamon', hex: '#9A5A32', family: 'brown-tan', zhName: '肉桂棕 / 红棕', enName: 'Cinnamon', marketRef: '红棕 · Cinnamon', tipZh: '赤狐、红熊猫与熊系经典色', tipEn: 'Rich reddish-brown for foxes & red pandas' },
  { id: 'chestnut', hex: '#6F3F26', family: 'brown-tan', zhName: '栗子棕 / 咖啡棕', enName: 'Chestnut Brown', marketRef: '深咖 · Chestnut', tipZh: '扎实深棕，配奶油色极有质感', tipEn: 'Classic deep natural brown' },
  { id: 'espresso', hex: '#3E271E', family: 'brown-tan', zhName: '黑巧深棕', enName: 'Espresso / Dark Brown', marketRef: '黑棕 · Dark Brown', tipZh: '比纯黑更柔和的深色花纹替代色', tipEn: 'Softer dark alternative to black markings' },

  // Reds & Pinks
  { id: 'sakura-pink', hex: '#F7C6D4', family: 'red-pink', zhName: '樱花粉 / 浅粉', enName: 'Baby / Sakura Pink', marketRef: '浅粉 · Baby Pink', tipZh: '内耳短毛/兔毛与甜系兽设首选', tipEn: 'Go-to pink for inner ears & pastel suits' },
  { id: 'bubblegum-pink', hex: '#EC84A8', family: 'red-pink', zhName: '糖果粉 / 芭比粉', enName: 'Bubblegum Pink', marketRef: '中粉 · Bubblegum', tipZh: '饱和度适中，聚光灯下非常出片', tipEn: 'Vibrant medium pink that pops on camera' },
  { id: 'hot-magenta', hex: '#D6387B', family: 'red-pink', zhName: '玫红 / 火龙果粉', enName: 'Hot Pink / Magenta', marketRef: '玫红 · Magenta', tipZh: '赛博/霓虹系兽装高饱和点缀色', tipEn: 'Bold neon accent for cyber fursuits' },
  { id: 'coral-peach', hex: '#F08A74', family: 'red-pink', zhName: '蜜桃珊瑚粉', enName: 'Coral Peach', marketRef: '珊瑚橘粉 · Coral', tipZh: '暖调肉垫、腮红与橘粉兽设百搭', tipEn: 'Warm coral great for pawpads & accents' },
  { id: 'crimson-red', hex: '#C62834', family: 'red-pink', zhName: '正红 / 绯红', enName: 'Crimson Red', marketRef: '大红 · Crimson', tipZh: '经典龙系/赤狼主色，注意防串色清洗', tipEn: 'Classic bold red; wash cold to avoid bleed' },
  { id: 'wine-burgundy', hex: '#771E2E', family: 'red-pink', zhName: '酒红 / 暗红', enName: 'Burgundy / Wine', marketRef: '酒红 · Burgundy', tipZh: '暗黑华丽风常选，质感高级', tipEn: 'Deep wine red for gothic/royal designs' },

  // Oranges & Yellows
  { id: 'peach-apricot', hex: '#F7C191', family: 'orange-yellow', zhName: '杏子橘 / 浅橘', enName: 'Apricot / Peach', marketRef: '浅杏橘 · Apricot', tipZh: '日系浅橘猫、奶橘柴犬常用', tipEn: 'Soft pastel orange for cute designs' },
  { id: 'fox-rust', hex: '#D46028', family: 'orange-yellow', zhName: '狐狸橘 / 铁锈橘', enName: 'Rust / Fox Orange', marketRef: '狐狸橘 · Rust', tipZh: '自然系赤狐最逼真的毛色', tipEn: 'Most natural realistic red-fox orange' },
  { id: 'tangerine', hex: '#F27D24', family: 'orange-yellow', zhName: '亮橘 / 活力橙', enName: 'Tangerine Orange', marketRef: '亮橙 · Orange', tipZh: '卡通老虎、元气橘猫高辨识度主色', tipEn: 'Bright toony tiger & vivid orange' },
  { id: 'butter-yellow', hex: '#F8E396', family: 'orange-yellow', zhName: '鹅黄 / 奶油黄', enName: 'Butter / Pastel Yellow', marketRef: '浅鹅黄 · Pastel Yellow', tipZh: '温柔浅黄，不显荧光刺眼', tipEn: 'Gentle pastel yellow, camera-friendly' },
  { id: 'sunflower-gold', hex: '#F0B82F', family: 'orange-yellow', zhName: '向日葵金黄', enName: 'Gold / Sunflower', marketRef: '金黄 · Gold', tipZh: '金色条纹、皇冠或暖黄点缀极佳', tipEn: 'Rich warm yellow-gold accent' },
  { id: 'mustard', hex: '#C89226', family: 'orange-yellow', zhName: '姜黄 / 琥珀金', enName: 'Mustard / Amber', marketRef: '姜黄 · Amber Gold', tipZh: '复古暖调，与深棕/墨绿超搭', tipEn: 'Earthy golden amber' },

  // Greens & Teals
  { id: 'mint-ice', hex: '#A5E3CF', family: 'green-teal', zhName: '薄荷冰绿', enName: 'Mint Green', marketRef: '薄荷绿 · Mint', tipZh: '清新系龙/猫设人气色，配纯白极干净', tipEn: 'Fresh pastel mint, pairs cleanly with white' },
  { id: 'lime-neon', hex: '#8FD136', family: 'green-teal', zhName: '荧光草绿 / 柠檬绿', enName: 'Lime / Neon Green', marketRef: '荧光绿 · Neon Lime', tipZh: '电音/赛博兽装高吸睛配色', tipEn: 'High-energy rave & cyber accent' },
  { id: 'sage-green', hex: '#7FA07A', family: 'green-teal', zhName: '豆沙灰绿 / 鼠尾草', enName: 'Sage Green', marketRef: '灰绿 · Sage', tipZh: '森系自然风，低饱和非常高级', tipEn: 'Muted woodland sage green' },
  { id: 'emerald-forest', hex: '#1F7A53', family: 'green-teal', zhName: '森林绿 / 祖母绿', enName: 'Forest / Emerald', marketRef: '墨绿/深绿 · Forest', tipZh: '森系鹿、龙与奇幻生物常用深绿', tipEn: 'Deep rich woodland green' },
  { id: 'aqua-turquoise', hex: '#2EBAC6', family: 'green-teal', zhName: '湖水青 / 蒂芙尼蓝绿', enName: 'Turquoise / Aqua', marketRef: '蒂芙尼蓝 · Turquoise', tipZh: '兽圈超级爆款色！展场一眼认出', tipEn: 'Fan-favorite bright fursuit aqua' },
  { id: 'deep-teal', hex: '#146B78', family: 'green-teal', zhName: '孔雀青 / 深蓝绿', enName: 'Deep Teal', marketRef: '孔雀蓝 · Teal', tipZh: '海兽/鲨鱼/水系龙极佳主色', tipEn: 'Rich marine teal for aquatic sonas' },

  // Blues & Purples
  { id: 'ice-sky', hex: '#AEDBF5', family: 'blue-purple', zhName: '冰蓝 / 浅天蓝', enName: 'Baby / Ice Blue', marketRef: '浅冰蓝 · Baby Blue', tipZh: '浅蓝白狐、天使龙、云朵系头号热卖色', tipEn: 'Top-selling light blue for foxes & angels' },
  { id: 'sky-azure', hex: '#4AA3E8', family: 'blue-purple', zhName: '天空蓝 / 晴蓝', enName: 'Sky / Azure Blue', marketRef: '天蓝 · Sky Blue', tipZh: '经典卡通蓝狼、蓝犬明快主色', tipEn: 'Vibrant classic blue canine fur' },
  { id: 'dusty-blue', hex: '#6B89AD', family: 'blue-purple', zhName: '雾霾蓝 / 莫兰迪蓝', enName: 'Dusty / Denim Blue', marketRef: '雾霾蓝 · Dusty Blue', tipZh: '耐脏又有质感，日系清冷风首选', tipEn: 'Muted desaturated slate-blue' },
  { id: 'royal-blue', hex: '#1F52B8', family: 'blue-purple', zhName: '宝蓝 / 皇家蓝', enName: 'Royal Blue', marketRef: '宝蓝 · Royal Blue', tipZh: '饱和度高、舞台灯光下非常亮眼', tipEn: 'Saturated royal blue with strong presence' },
  { id: 'midnight-navy', hex: '#1C294A', family: 'blue-purple', zhName: '藏青 / 午夜蓝', enName: 'Midnight Navy', marketRef: '藏蓝 · Navy', tipZh: '星空系主色，比纯黑更有通透感', tipEn: 'Starry night dark blue, richer than black' },
  { id: 'lavender', hex: '#C6B0E8', family: 'blue-purple', zhName: '香芋紫 / 薰衣草紫', enName: 'Lavender', marketRef: '浅香芋紫 · Lavender', tipZh: '梦幻马卡龙系最热门浅紫', tipEn: 'Dreamy pastel lilac-lavender' },
  { id: 'amethyst-purple', hex: '#7D4CC2', family: 'blue-purple', zhName: '紫水晶 / 葡萄紫', enName: 'Amethyst Purple', marketRef: '中紫 · Purple', tipZh: '魔法/星云/蝙蝠系主色调', tipEn: 'Classic vivid fursuit purple' },
  { id: 'plum-eggplant', hex: '#49225E', family: 'blue-purple', zhName: '深梅紫 / 暗夜紫', enName: 'Dark Plum', marketRef: '深紫 · Dark Purple', tipZh: '暗黑紫黑过渡，配冰蓝/亮粉超帅', tipEn: 'Deep gothic plum-violet' },
  { id: 'periwinkle', hex: '#8894E8', family: 'blue-purple', zhName: '长春花蓝紫', enName: 'Periwinkle', marketRef: '蓝紫 · Periwinkle', tipZh: '介于蓝与紫之间，赛博/星辰设绝配', tipEn: 'Soft blue-violet bridge shade' },
  { id: 'rose-dust', hex: '#C98A96', family: 'red-pink', zhName: '干枯玫瑰粉', enName: 'Dusty Rose', marketRef: '豆沙粉 · Dusty Rose', tipZh: '温柔莫兰迪粉，不过分甜腻', tipEn: 'Elegant muted rose pink' },
]
