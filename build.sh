#!/usr/bin/env bash
# Exit immediately if a command exits with a non-zero status
set -o errexit

echo "===> Setting up FFmpeg binary..."
if ! command -v ffmpeg &> /dev/null; then
    mkdir -p bin
    if [ ! -f "bin/ffmpeg" ]; then
        echo "Downloading static FFmpeg for Linux..."
        curl -sL https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz | tar -xJ --strip-components=1 -C bin/
    fi
    export PATH="$PWD/bin:$PATH"
fi

echo "===> Upgrading pip..."
python -m pip install --upgrade pip

echo "===> Installing PyTorch (CPU version to prevent memory/timeout issues)..."
pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu

echo "===> Installing project dependencies..."
pip install -r requirements.txt

echo "===> Collecting static files with WhiteNoise..."
python manage.py collectstatic --no-input

echo "===> Applying database migrations..."
python manage.py makemigrations assistant --no-input
python manage.py migrate

echo "===> Build completed successfully!"
