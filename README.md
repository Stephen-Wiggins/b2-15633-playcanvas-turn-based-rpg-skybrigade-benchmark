# 云海舰队　SkyBrigade Tactics

AetherTurn RPG · #06621 · PlayCanvas 3 对 3 回合制 RPG · 专家

夺回五艘巡空舰，击溃叛军旗舰。

![实机开局](docs/opening.png)

## 直接试玩

解压后用支持 WebGL 2 的 Chrome 打开 **AetherTurn-06621.html**。首次打开即可作战，无需联网、登录或安装。按 H 查看玩法。点击敌人或按 Q / E 切换目标，方向键移动，按 1–5 依次使用普攻、术法、震荡炮、坚守和待机。顶部行动条只显示序位与图标、头顶只显示血量，名字统一在底部面板。右上角可调整速度、开关音效或确认重开。右下方战报可查看最近 48 条记录。

先用震荡炮把风盗滑推撞箱（耗 2 MP、隔两个本人行动冷却；橙格预演击退路径与总收益）。地形杀是核心：撞箱/撞人 +20、先滑一格再撞蓄势 +26、撞船边坠边 +28（蓄势 +34）、撞人连锁顶退（可三段）、撞箱碎片溅射箱旁敌人。贴箱是掩体（普攻/术法/单体敌炮 −6），但炮击与碰撞无视掩体。敌人会集火残血、克制优先、走位避开击退线并贴箱找掩体；铁枭齐射提前一回合预告，残血后装甲展开、齐射加重并锁定残血，齐射无视掩体，提前坚守。拖局太久舰炮校准会加重敌炮。

三人分工不同：焰炮（宽厚、肩扛双联重炮）甲板重炮 22 / 燃烧弹 30（克制 45）/ 盾 30，逐风（瘦高、双匕）疾风连射 16 / 裂风弹 34（克制 51）/ 盾 18 回复最高，潮汐（电弧法杖）电弧步枪 18 / 电弧弹 28（克制 42）/ 盾 26。逐风可在行动前靠近目标，让其他人攻击时触发追击。前四战结束后选火力 +4 或生命 +14。连续使用普攻/术法/震荡炮或纯坚守都会在中途团灭，要靠走位、换目标与地形杀险胜。

[手机竖屏](docs/mobile.png) · [战斗实况](docs/combat.png) · [胜利](docs/victory.png) · [战败](docs/defeat.png)

## 复现与验收

使用 Node.js 20 或 22，命令在解压后的工程根目录运行。首次安装需 npm 网络或完整缓存。macOS 默认使用系统 Google Chrome。其他系统可设置 CHROME_PATH 或进入 03_reference_solution 运行 npx playwright install chromium。

```sh
npm ci --prefix 02_starter_project
npm ci --prefix 03_reference_solution
npm run build --prefix 02_starter_project
npm run build --prefix 03_reference_solution
node 04_tests/logic.mjs
node 04_tests/verify_e2e.mjs --target 03_reference_solution --seed 20261227 --strict --report 04_tests/req_coverage.json
node 04_tests/verify_e2e.mjs --offline --report 04_tests/offline_report.json
node 04_tests/provenance_dedup_check.mjs --strict
```

另行运行反例。只有退出码 1 且包含 MISSING_COMBAT 才表示起始工程在预定位置失败。浏览器缺失、构建失败或其他错误均不能算作反例通过。

```sh
node 04_tests/verify_e2e.mjs --target 02_starter_project --seed 20261227
```

[原始需求](01_spec/original_prompt.md) · [起始工程](02_starter_project/SETUP_ENV.md) · [参考工程](03_reference_solution/SETUP_ENV.md) · [浏览器报告](04_tests/req_coverage.json) · [试玩评分](05_agent_playtest/AGENT_PLAYTEST_GUIDE.md) · [来源与许可](PROVENANCE_AND_LICENSE.md)


## 验收补充

首炮滑行撞箱共 41 点伤害。限制震荡炮连续使用，行动条中每名存活者只出现一次。修正边缘连锁预览，避免把下一行的单位误计为碰撞对象。

起始工程保留渲染、目标选择和行动队列。请从 src/game.ts 的 play 开始，补齐出招、资源消耗、敌人决策及终局判定。

在工程根目录执行 `node 04_tests/stress.mjs`，用 180 个种子各重复运行两次并比对状态。运行 `node 04_tests/ui-regression.mjs`，用 Chrome 断网测试 11 种视口、触摸选敌、弹窗暂停和重开。手机与平板采用浏览器模拟。

[桌面效果](docs/viewport-1280.png) · [手机效果](docs/viewport-390.png) · [横屏](docs/viewport-667.png) · [小屏](docs/viewport-320.png)

## 操作复测

用鼠标或触屏点蓝格即可移动，键盘方向键也可移动。竖屏时会扩大甲板并提高俯角。以下命令在 Chrome 模拟的 390 × 844 触屏上断网重放五战，逐步检查可移动格和可选敌人的中心，记录实际落点。
  
```sh
node 04_tests/verify_e2e.mjs --offline --touch --strict --report 04_tests/touch_report.json
```

[触控复测报告](04_tests/touch_report.json) · [竖屏截图](docs/viewport-390.png)
