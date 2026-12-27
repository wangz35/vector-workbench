# VECTOR 改枪分析台

面向《三角洲行动》PC 烽火地带的离线配装对比工具。内置 AS Val、汤姆逊、K416、SVCH、腾龙、MK47 和 K437，支持导入自定义枪械、比较精校、调整评分权重、查看持枪和开镜移速、导出 CSV。

**[下载单文件离线版](https://github.com/wangz35/vector-workbench/releases/latest/download/vector-workbench.html)** · [版本记录](https://github.com/wangz35/vector-workbench/releases) · [使用说明](workbench/使用说明.md)

用 Chrome 或 Edge 打开下载的 HTML 即可使用。也可以从仓库下载 [改枪分析台.html](改枪分析台.html)。浏览器内新增的枪械和设置保存在本机。换设备或移动页面前，请从「本地枪械库」导出自定义记录。

## v1.1.0 新增枪械

MK47 固定 AKM 40 发延长匣，在筛选区选择余烬或鏖战。更换枪管会同步更新兼容前握把、护木片容量和初速。K437 固定长矛手长枪管和 45 发扩容。两把枪都支持枪口对比、枪管反拉、屏息重排和自定义权重。

![MK47 鏖战枪管的屏息配装榜](docs/mk47.png)

[查看 K437 配装榜](docs/k437.png) · [查看 SVCH 屏息重排](docs/svch.png)

## 怎么读两种排名

1. 点击枪名或「本地枪械库」切换枪械。在左侧设置开镜时间、下拉上限及配件。可以切换精校策略、固定某个弹匣，也可以比较护木片组合。
2. 「配装榜」保留每组主配件的最佳精校和护木片。「精校榜」逐档排名。
3. 「屏息模式」下的非屏息排名只比较原来入围的全部方案。松开屏息时保留配件、精校、护木片和权重，不再按下拉或开镜重新筛选。金色显示前 20 名，其余显示 20+。单独的「非屏息」页有独立的入围范围。

例如选择 SVCH、25 发扩容、开镜 < 320 ms、下拉 ≤ 1.00×，使用「下拉优先」、自动精校、护木片自动混搭和屏息时长跟随弹匣。当前模型会给出 1,529 组配装。第 5 组幻影＋MRGS 在同一批方案中松开屏息后排第 19。

## 为什么能在浏览器里计算

- **预计算误差曲线**。枪械包已经保存射击节奏、基础下拉速度和后坐误差系数。对固定的模拟样本，误差平方的平均值可以写成倍率的二次式。页面代入配件倍率再开平方，省去每次换配件都重新模拟逐发误差的工作。
- **复用计算**。引擎按操控值复用开镜档位表，同一组护木片不区分摆放顺序。配装榜会比较当前候选可达的最高分，跳过肯定无法胜出的分支。
- **维护短榜单**。边搜索边维护屏息前 N 和同一批方案的非屏息前 20 名。界面只接收需要显示的结果。支持 Web Worker 的浏览器在后台线程计算，拖动滑块时优先处理最新请求。

## 数据与局限

内置模型基于 [DFTTK](https://dfttk.com/firefight/builder) 的 `20261210-midseason-balance.1` 属性与连射数据快照。更新游戏后请重新核对关键读数。工具独立运行，不读取游戏进程，也不控制鼠标。

下拉 1.00× 固定对应非屏息 AS Val 幻影＋UR 特种＋天蝎座。比较的是前 15 发的平均垂直上移速度，弹匣不足时缩短窗口。瞬时跳幅、实际鼠标距离和命中率不能从该比值直接推断。屏息榜默认的每发预留一秒是自定义筛选规则。详见[使用说明](workbench/使用说明.md)和[添加枪械](workbench/添加枪械.md)。

## 从源码构建

`workbench/guns/` 保存可编辑的模型包。`workbench/engine.js` 负责筛选和打分，`workbench/app.js` 负责交互。用 Python 3.10 或以上版本的标准库打包，用 Node.js 22 或以上版本做离线验证。相关命令均从仓库根目录运行。

```sh
python -X utf8 workbench/build.py
node workbench/test-engine.cjs
node workbench/test-axes.cjs
node workbench/test-pull.cjs
node workbench/test-rank-map.cjs
node workbench/test-thompson.cjs
node workbench/test-rifles.cjs
node workbench/test-tenglong.cjs
node workbench/test-mk.cjs
node workbench/benchmark.cjs
```

基准测试对每把枪测一次首次排名，再复算五次并检查结果一致。计时不含浏览器绘制。此版本提供离线分析台源码与预计算模型，不包含游戏安装文件、第三方原始数据快照或原始数据采集脚本。
