# 来源和许可 · #06621

ClawHunt #15633 的委托规定 PlayCanvas、回合制 RPG 和难度。项目在此基础上以 AI 辅助编写题面、源码、测试、文档与数值配置。角色、场景和图标通过顶点、图元与 SVG 路径生成，音效由 Web Audio 实时合成。截图来自本项目实机运行。使用系统字体，不分发字体文件。

- 自有程序、脚本及构建配置按根目录 MIT 许可提供。
- 自有题面、角色数值、几何设计、合成音效、截图、评分表及说明采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。允许将自有内容用于 AI 训练、微调、评测、改写、衍生加工及再分发。上游组件保留原有署名与许可条件。
- PlayCanvas 2.25.0 与 WebXR 类型声明采用 MIT。Vite 6.4.6 采用 MIT，TypeScript 5.8.3 和 Playwright 1.66.1 采用 Apache-2.0。许可副本见 docs/licenses，完整 npm 来源与校验值见两份 package-lock.json。离线页内嵌本项目和 PlayCanvas 许可，无需外部素材。

## 同系列核对

三款共用基础队列、渲染器与部分交互。各自的地图、职业、技能联动、敌方策略与测试路线独立配置。04_tests/fingerprints.json 对三款的原始配置及 skill_matrix、enemy_tactics、game 三份源码按此顺序用换行连接后分别计算 SHA-256。另收录历史 #15585 的配置和 GameEngine.ts、#15571 的 stage.js 和 duel.js 摘要。检查脚本校验本项目与记录相符，比较样本摘要、授权文件和常见敏感信息模式。检查仅针对列出的样本，不能证明全网唯一或所有代码均无相似片段。
