#!/bin/bash
# 从源码构建纸绘。所有资源只写入本项目目录。
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(uname -s)" != Darwin ]] || [[ "$(uname -m)" != arm64 ]]; then
    echo '请在 Apple 芯片的 Mac 上使用原生终端构建纸绘。' >&2
    exit 1
fi
if ! command -v python3 >/dev/null || ! xcrun --find coremlcompiler >/dev/null 2>&1; then
    echo '需要 Python 3 和完整版 Xcode。请先打开 Xcode，完成初始化并选好命令行工具。' >&2
    exit 1
fi
mkdir -p build
echo '1/3  打包编辑器'
python3 - <<'PY'
import hashlib
from pathlib import Path
import subprocess
import sys
from tempfile import NamedTemporaryFile

source = Path("src")
markup = (source / "ui.html").read_text(encoding="utf-8")
if markup.count("/*BUNDLED*/") != 1:
    sys.exit("无法打包，请检查 src/ui.html 中的 /*BUNDLED*/ 标记。")
scripts = ["pdf", "split", "retouch", "restore", "editor"]
bundle = "\n".join((source / (name + ".js")).read_text(encoding="utf-8") for name in scripts)
Path("build/studio.html").write_text(markup.replace("/*BUNDLED*/", bundle), encoding="utf-8")

print("2/3  准备 LaMa 模型。首次构建需要下载约 217 MB。", flush=True)
revision = "201e8419315fdf26a822cfd1d15c94bc9d48d258"
url = "https://huggingface.co/gumka/lama-coreml/resolve/" + revision + "/LaMa.mlpackage/"
files = {
    "Manifest.json": "c814fff3cedf827c044094545ef80b0280b6cb8dd0e5c0bcf69fd31921191e58",
    "Data/com.apple.CoreML/model.mlmodel": "06a100ef99e0fd16326a3a8c4a687d13f7b26f544ea906a75338932d8554f953",
    "Data/com.apple.CoreML/weights/weight.bin": "d0541f6044a94cd4982bfdac074fc1ccfe11d8f1f590c299d6b5071b501fc184",
}

def matches(path, expected):
    if not path.is_file() or path.is_symlink():
        return False
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest() == expected

for name, expected in files.items():
    dest = Path("model/LaMa.mlpackage") / name
    if matches(dest, expected):
        print("已验证缓存", name, flush=True)
        continue
    dest.parent.mkdir(parents=True, exist_ok=True)
    print("正在下载", name, flush=True)
    with NamedTemporaryFile(dir=dest.parent, delete=False) as tmp:
        part = Path(tmp.name)
    try:
        subprocess.run([
            "/usr/bin/curl", "-q", "--fail", "--location", "--proto", "=https",
            "--proto-redir", "=https", "--retry", "3", "--retry-all-errors",
            "--connect-timeout", "25", "--max-time", "1200", "--progress-bar",
            "--output", str(part), url + name
        ], check=True)
        if not matches(part, expected):
            sys.exit("模型文件校验失败，已跳过编译。请检查网络后重新运行 bash build.sh。")
        part.replace(dest)
    except subprocess.CalledProcessError:
        sys.exit("下载失败。请检查与 huggingface.co 的连接，然后重新运行 bash build.sh。")
    finally:
        part.unlink(missing_ok=True)
PY

echo '3/3  编译 Core ML 模型和 Mac 应用'
xcrun coremlcompiler compile model/LaMa.mlpackage model
bash native/build.sh build/studio.html 'build/纸绘.app'
echo '构建成功。运行 open build/纸绘.app 即可启动。'
