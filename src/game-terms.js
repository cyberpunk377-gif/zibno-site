// Chinese -> English for game menus, in the short style English game clients use.
// Checked before any translation model: exact match first, then a label built from these parts.
// English names follow the site's settings glossary (Graphics, Frame rate, Sensitivity, Gyroscope, Fire button...).
export const TERMS = {
  // menus and tabs
  设置: 'Settings', 系统设置: 'System Settings', 基础设置: 'Basic Settings', 基本设置: 'Basic Settings', 操作设置: 'Controls', 画面设置: 'Graphics',
  画质设置: 'Graphics', 图像设置: 'Graphics', 音效设置: 'Audio', 声音设置: 'Audio', 音频设置: 'Audio', 灵敏度设置: 'Sensitivity', 拾取设置: 'Pickup Settings',
  载具设置: 'Vehicle Settings', 录像设置: 'Replay Settings', 选将设置: 'Draft Settings', 网络设置: 'Network', 语言设置: 'Language', 账号设置: 'Account',
  隐私设置: 'Privacy', 通用设置: 'General', 其他设置: 'Other', 更多设置: 'More Settings', 高级设置: 'Advanced', 按键设置: 'Key Bindings', 键位设置: 'Key Bindings',
  按键自定义: 'Customize Buttons', 局内按键自定义: 'In-Match Button Layout', 自定义布局: 'Custom Layout', 布局: 'Layout', 自定义面板: 'Customize HUD', 自定义: 'Custom',
  基础: 'Basic', 操作: 'Controls', 画面: 'Graphics', 图像: 'Graphics', 声音: 'Audio', 音效: 'Sound Effects', 音乐: 'Music', 语音: 'Voice', 战斗: 'Combat',
  录像: 'Replay', 网络: 'Network', 其他: 'Other', 通用: 'General', 辅助: 'Assist', 准星: 'Crosshair', 手柄: 'Controller', 键鼠: 'Keyboard & Mouse',
  // lobby
  开始游戏: 'Start', 开始: 'Start', 开始匹配: 'Find Match', 匹配: 'Matchmaking', 匹配中: 'Matching…', 排位: 'Ranked', 排位赛: 'Ranked', 排位模式: 'Ranked',
  匹配模式: 'Casual', 娱乐模式: 'Arcade', 模式选择: 'Select Mode', 选择模式: 'Select Mode', 训练场: 'Training Ground', 靶场: 'Shooting Range', 训练: 'Training',
  商城: 'Store', 商店: 'Shop', 仓库: 'Inventory', 背包: 'Backpack', 好友: 'Friends', 战队: 'Clan', 公会: 'Guild', 邮件: 'Mail', 任务: 'Missions', 活动: 'Events',
  通行证: 'Battle Pass', 战令: 'Battle Pass', 赛季: 'Season', 签到: 'Check-in', 福利: 'Rewards', 奖励: 'Rewards', 领取: 'Claim', 充值: 'Top Up', 抽奖: 'Draw',
  英雄: 'Heroes', 角色: 'Character', 皮肤: 'Skins', 武器: 'Weapons', 枪械: 'Guns', 配件: 'Attachments', 改装: 'Gunsmith', 装备: 'Gear', 道具: 'Items', 地图: 'Map',
  战绩: 'Match History', 排行榜: 'Leaderboard', 个人信息: 'Profile', 公告: 'News', 客服: 'Support', 帮助: 'Help', 退出: 'Exit', 退出游戏: 'Quit Game',
  退出登录: 'Log Out', 登录: 'Log In', 注册: 'Sign Up', 确定: 'OK', 确认: 'Confirm', 取消: 'Cancel', 返回: 'Back', 关闭: 'Off', 打开: 'On', 开启: 'On',
  保存: 'Save', 应用: 'Apply', 重置: 'Reset', 恢复默认: 'Reset to Default', 默认: 'Default', 购买: 'Buy', 使用: 'Use', 分享: 'Share', 删除: 'Delete', 编辑: 'Edit',
  // on / off / levels
  开: 'On', 关: 'Off', 是: 'Yes', 否: 'No', 低: 'Low', 中: 'Medium', 高: 'High', 极低: 'Very Low', 较低: 'Low', 较高: 'High', 极高: 'Very High',
  超高: 'Ultra', 极致: 'Extreme', 超清: 'Ultra HD', 高清: 'HD', 标清: 'SD', 流畅: 'Smooth', 均衡: 'Balanced', 精致: 'Fine', 自动: 'Auto', 手动: 'Manual',
  无: 'None', 全部: 'All', 慢: 'Slow', 快: 'Fast', 标准: 'Standard', 经典: 'Classic', 简单: 'Easy', 困难: 'Hard', 普通: 'Normal', 原始: 'Original', 新版: 'New',
  // graphics
  画质: 'Graphics', 画面质量: 'Graphics Quality', 图像质量: 'Graphics Quality', 帧率: 'Frame Rate', 帧数: 'Frame Rate', 高帧率: 'High Frame Rate',
  高帧率模式: 'High Frame Rate Mode', 分辨率: 'Resolution', 渲染精度: 'Render Quality', 渲染分辨率: 'Render Resolution', 阴影: 'Shadows', 阴影质量: 'Shadow Quality',
  抗锯齿: 'Anti-aliasing', 景深: 'Depth of Field', 粒子质量: 'Particle Quality', 特效: 'Effects', 特效质量: 'Effects Quality', 纹理质量: 'Texture Quality',
  贴图质量: 'Texture Quality', 材质: 'Textures', 光照: 'Lighting', 光影: 'Lighting', 泛光: 'Bloom', 动态模糊: 'Motion Blur', 垂直同步: 'V-Sync', 亮度: 'Brightness',
  对比度: 'Contrast', 色彩: 'Color', 色彩模式: 'Color Mode', 风格: 'Style', 视野: 'Field of View', 视野范围: 'Field of View', 角色描边: 'Character Outline',
  描边: 'Outline', 高清显示: 'HD Display', 省电模式: 'Power Saving', 节能模式: 'Power Saving', 性能模式: 'Performance Mode', 画面风格: 'Visual Style',
  相机高度: 'Camera Height', 镜头高度: 'Camera Height', 后处理: 'Post-processing', 环境光遮蔽: 'Ambient Occlusion', 植被: 'Foliage', 体积雾: 'Volumetric Fog',
  // controls, aim, sensitivity
  灵敏度: 'Sensitivity', 镜头灵敏度: 'Camera Sensitivity', 开镜灵敏度: 'ADS Sensitivity', 开火灵敏度: 'Firing Sensitivity', 陀螺仪: 'Gyroscope',
  陀螺仪灵敏度: 'Gyroscope Sensitivity', 陀螺仪开关: 'Gyroscope', 动态灵敏度: 'Dynamic Sensitivity', 镜头: 'Camera', 视角: 'Camera', 第一人称: 'First Person',
  第三人称: 'Third Person', 第一人称视角: 'First-Person View', 第三人称视角: 'Third-Person View', 开火: 'Fire', 开火按钮: 'Fire Button', 开火键: 'Fire Button',
  开火方式: 'Fire Mode', 开火模式: 'Fire Mode', 射击模式: 'Fire Mode', 射击: 'Shoot', 一键开镜开火: 'Quick Scope Fire', 腰射: 'Hip Fire', 腰射开火: 'Hip Fire',
  自动开火: 'Auto Fire', 开镜: 'Aim Down Sights', 开镜模式: 'ADS Mode', 机瞄: 'Iron Sights', 瞄准: 'Aim', 瞄准镜: 'Scope', 辅助瞄准: 'Aim Assist', 瞄准辅助: 'Aim Assist',
  瞄准响应速度: 'Aim Response Speed', 红点: 'Red Dot', 倍镜: 'Scope', 二倍镜: '2x Scope', 三倍镜: '3x Scope', 四倍镜: '4x Scope', 六倍镜: '6x Scope', 八倍镜: '8x Scope',
  移动: 'Move', 移动方向: 'Move Direction', 摇杆: 'Joystick', 固定摇杆: 'Fixed Joystick', 跳跃: 'Jump', 蹲下: 'Crouch', 下蹲: 'Crouch', 趴下: 'Prone', 奔跑: 'Sprint',
  冲刺: 'Sprint', 疾跑: 'Sprint', 自动奔跑: 'Auto Sprint', 换弹: 'Reload', 装弹: 'Reload', 近战: 'Melee', 投掷: 'Throw', 投掷物: 'Throwables', 技能: 'Skills', 大招: 'Ultimate',
  拾取: 'Pick Up', 自动拾取: 'Auto Pickup', 探头: 'Lean', 左探头: 'Lean Left', 右探头: 'Lean Right', 侧身: 'Lean', 转向模式: 'Turn Mode', 转向: 'Turn', 拖动: 'Drag',
  操作模式: 'Control Mode', 操作方式: 'Control Mode', 按键大小: 'Button Size', 按键透明度: 'Button Opacity', 透明度: 'Opacity', 大小: 'Size', 震动: 'Vibration',
  振动: 'Vibration', 手机震动: 'Vibration', 技能释放方式: 'Skill Cast Mode', 快捷消息: 'Quick Messages', 快捷技能加点: 'Quick Skill Upgrade', 快捷装备购买: 'Quick Item Buy',
  技能画中画: 'Skill Picture-in-Picture', 小地图: 'Minimap', 小地图瞄准: 'Minimap Aim', 无目标时释放: 'Cast Without Target', 取消释放: 'Cancel Cast', 敌方目标: 'Enemy Target',
  抬起释放: 'Release on Lift', 按下释放: 'Release on Press', 全英雄通用: 'All Heroes', 单英雄自定义: 'Per Hero', 操作检测: 'Control Check', 批量应用: 'Apply to All',
  // audio
  总音量: 'Master Volume', 音量: 'Volume', 音乐音量: 'Music Volume', 音效音量: 'SFX Volume', 语音音量: 'Voice Volume', 麦克风: 'Microphone', 扬声器: 'Speaker',
  听筒: 'Earpiece', 队伍语音: 'Team Voice', 全队语音: 'Team Voice', 小队语音: 'Squad Voice', 背景音乐: 'Background Music', 脚步声: 'Footsteps', 声音可视化: 'Sound Visualization',
  // network / misc
  延迟: 'Ping', 网络延迟: 'Ping', 丢包: 'Packet Loss', 服务器: 'Server', 区服: 'Server', 局内打字: 'In-Match Chat', 聊天: 'Chat', 弹幕: 'Live Comments', 举报: 'Report',
  隐私政策: 'Privacy Policy', 服务条款: 'Terms of Service', 用户协议: 'User Agreement', 儿童隐私保护指引: 'Children\'s Privacy Guide', 游戏许可服务协议: 'Game License Agreement',
  二级密码: 'Secondary Password', 有困难请点我: 'Need Help?', 已登录微信: 'Logged in with WeChat', 已登录QQ: 'Logged in with QQ', 版本: 'Version', 当前版本: 'Current Version',
  下载: 'Download', 更新: 'Update', 资源下载: 'Downloads', 清理缓存: 'Clear Cache', 修复: 'Repair', 语言: 'Language', 中文: 'Chinese', 英文: 'English',
  多人对战: 'Multiplayer', 多人: 'Multiplayer', 对战: 'Battle', 单人: 'Solo', 双人: 'Duo', 四人: 'Squad', 配置: 'Settings', 画面配置: 'Graphics Settings', 效果: 'Effects',
  辉光: 'Bloom', 实时阴影: 'Real-time Shadows', 联系客服: 'Contact Support', 隐私策略: 'Privacy Policy', 腾讯: 'Tencent', 腾讯游戏: 'Tencent Games',
  腾讯游戏许可及服务协议: 'Tencent Games License Agreement', 音画设置: 'Audio & Video', 全局灵敏度: 'Global Sensitivity', 全局: 'Global', 转向灵敏度: 'Turn Sensitivity',
  全息: 'Holographic', 镜: 'Scope', 战术瞄准镜: 'Tactical Scope', 狙击枪: 'Sniper Rifle', 狙击: 'Sniper', 步枪: 'Rifle', 冲锋枪: 'SMG', 霰弹枪: 'Shotgun', 机枪: 'LMG',
  手枪: 'Pistol', 突击步枪: 'Assault Rifle', 射手步枪: 'Marksman Rifle', 不开镜: 'No Scope', 开镜时: 'When Aiming', 灵敏: 'Sensitivity', 陀螺: 'Gyro', 准心: 'Crosshair',
  准星颜色: 'Crosshair Color', 准星样式: 'Crosshair Style', 击中反馈: 'Hit Marker', 受击反馈: 'Damage Indicator', 伤害数字: 'Damage Numbers', 帧率显示: 'Show FPS',
  显示帧率: 'Show FPS', 网络显示: 'Show Ping', 画面比例: 'Aspect Ratio', 屏幕比例: 'Aspect Ratio', 刘海屏适配: 'Notch Fit', 全面屏适配: 'Screen Fit', 色盲模式: 'Colorblind Mode',
  血量: 'Health', 护甲: 'Armor', 头盔: 'Helmet', 子弹: 'Ammo', 弹药: 'Ammo', 击杀: 'Kills', 死亡: 'Deaths', 助攻: 'Assists', 胜利: 'Victory', 失败: 'Defeat', 队伍: 'Team',
  敌人: 'Enemy', 队友: 'Teammate', 载具: 'Vehicle', 驾驶: 'Drive', 跳伞: 'Parachute', 背包容量: 'Backpack Capacity', 显示: 'Display', 隐藏: 'Hide', 提示: 'Tips',
};

// labels that are a number plus a unit
const UNITS = [[/^(\d+)\s*帧$/, '$1 FPS'], [/^(\d+)\s*(?:倍|x|X)$/, '$1x'], [/^(\d+)\s*秒$/, '$1 s'], [/^(\d+)\s*分钟$/, '$1 min'], [/^(\d+)\s*级$/, 'Level $1'], [/^第\s*(\d+)\s*页$/, 'Page $1']];

const CJK = /[㐀-鿿]/;
const strip = (s) => s.replace(/[\s:：·•。，,、!！?？()（）【】\[\]「」"“”']/g, '');

// one label -> English from the dictionary, or null when a model is needed
export function lookup(text) {
  const t = strip(text).replace(/(\d+(?:\.\d+)?)倍/g, '$1x'); // 6倍 -> 6x (scopes, zoom)
  if (!t) return null;
  if (TERMS[t]) return TERMS[t];
  for (const [re, en] of UNITS) if (re.test(t)) return t.replace(re, en);
  // built from known parts: longest match first, at most 3 words (4 with a slash list), every Chinese character covered
  const parts = []; let i = 0, words = 0, slash = false;
  while (i < t.length) {
    let hit = null;
    for (let n = Math.min(12, t.length - i); n >= 1; n--) { const s = t.slice(i, i + n); if (TERMS[s]) { hit = s; break; } }
    if (hit) { parts.push(TERMS[hit]); i += hit.length; words++; continue; }
    if (t[i] === '/' || t[i] === '／') { parts.push('/'); i++; slash = true; continue; }
    const m = /^[0-9A-Za-z.%+\-]+/.exec(t.slice(i)); // keep numbers and Latin words as they are
    if (m) { parts.push(m[0]); i += m[0].length; continue; }
    return null;
  }
  if (!words || words > (slash ? 4 : 3) || !CJK.test(t)) return null;
  const en = parts.join(' ').replace(/ \/ /g, ' / ').replace(/\b(On|Off)\b (.+)/, '$2 $1');
  return en.charAt(0).toUpperCase() + en.slice(1);
}
