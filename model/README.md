# LaMa 图像补全模型

纸绘在本地使用 [Big LaMa 的 Core ML 版本](https://huggingface.co/gumka/lama-coreml/tree/201e8419315fdf26a822cfd1d15c94bc9d48d258) 补全被遮挡的区域。构建时从该固定版本下载模型文件并校验 SHA-256，随后用 Xcode 编译。源码仓库不存放模型权重。

- 原作由 Roman Suvorov 等人开发，见 [LaMa 项目](https://github.com/advimman/lama) 和 [论文](https://arxiv.org/abs/2109.07161)。
- Core ML 转换由 Daisuke Majima（john-rocky）完成，见 [LaMa-CoreML](https://huggingface.co/mlboydaisuke/LaMa-CoreML)。
- 分发版本由 Gumka 提供。模型沿用 [Apache License 2.0](LICENSE)。纸绘不修改模型权重。

应用将图像局部与灰度蒙版调整至 800 × 800 像素，运行模型后再把结果合成到选区。部分规则几何图形由编辑器直接根据轮廓重建。
