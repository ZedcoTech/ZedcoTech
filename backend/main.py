import os
import json
import uuid
import sqlite3
import shutil
import hmac
import re
from datetime import datetime, timezone
from threading import RLock

from flask import Flask, request, jsonify, send_from_directory
from werkzeug.utils import secure_filename


# =========================================================
# App & paths
# =========================================================

app = Flask(__name__)
if os.environ.get("TRUST_PROXY_HEADERS") == "1":
    # Only enable behind a trusted proxy which overwrites these headers.
    from werkzeug.middleware.proxy_fix import ProxyFix
    app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)
app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024  # 50 MB

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, "server_data")
ASSETS_DIR = os.path.join(DATA_DIR, "assets")
STORIES_DIR = os.path.join(DATA_DIR, "stories")
AUDIO_DIR = os.path.join(DATA_DIR, "audio")
COVERS_DIR = os.path.join(DATA_DIR, "covers")
DATABASE_PATH = os.path.join(DATA_DIR, "shahrzad.db")

CATEGORIES = ["characters", "char_bgs", "scene_bgs"]
ALLOWED_IMG = {"png", "jpg", "jpeg", "webp"}
ALLOWED_AUDIO = {"mp3", "wav", "ogg", "m4a"}

os.makedirs(DATA_DIR, exist_ok=True)
for category in CATEGORIES:
    os.makedirs(os.path.join(ASSETS_DIR, category), exist_ok=True)

for directory in (STORIES_DIR, AUDIO_DIR, COVERS_DIR):
    os.makedirs(directory, exist_ok=True)

# Protects concurrent writes to the same process.
# SQLite itself also handles transactions and database locking.
db_lock = RLock()


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def get_db():
    connection = sqlite3.connect(DATABASE_PATH, timeout=15)
    connection.row_factory = sqlite3.Row
    return connection


def init_database():
    with db_lock:
        connection = get_db()
        try:
            connection.execute("""
                CREATE TABLE IF NOT EXISTS story_ratings (
                    story_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (story_id, user_id)
                )
            """)
            connection.execute("""
                CREATE INDEX IF NOT EXISTS idx_story_ratings_story
                ON story_ratings(story_id)
            """)
            connection.execute("""CREATE TABLE IF NOT EXISTS story_comments (
                id TEXT PRIMARY KEY, story_id TEXT NOT NULL, user_id TEXT NOT NULL,
                display_name TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL
            )""")
            connection.execute("CREATE INDEX IF NOT EXISTS idx_comments_story ON story_comments(story_id, created_at DESC)")
            connection.commit()
        finally:
            connection.close()


init_database()


# =========================================================
# Common helpers
# =========================================================

def is_allowed(filename, allowed_set):
    return (
        bool(filename)
        and "." in filename
        and filename.rsplit(".", 1)[1].lower() in allowed_set
    )


def safe_id(value):
    value = secure_filename(str(value or "").strip())
    return value if value and value not in {".", ".."} else None


def safe_folder_name(value):
    cleaned = secure_filename(str(value or "").strip())
    return cleaned if cleaned and cleaned not in {".", ".."} else None


def safe_relative_path(value):
    """Reject absolute paths and parent-directory traversal."""
    value = str(value or "").replace("\\", "/").strip()
    parts = value.split("/")
    if not value or value.startswith("/") or any(p in {"", ".", ".."} for p in parts):
        return None
    cleaned_parts = [secure_filename(p) for p in parts]
    if any(not p for p in cleaned_parts):
        return None
    return os.path.join(*cleaned_parts)


def absolute_url(path):
    if not path:
        return ""
    if str(path).startswith(("http://", "https://")):
        return path
    return f"/{str(path).lstrip('/')}"


def load_story_file(story_id):
    sid = safe_id(story_id)
    if not sid:
        return None, None
    path = os.path.join(STORIES_DIR, f"{sid}.json")
    if not os.path.isfile(path):
        return sid, None
    try:
        with open(path, "r", encoding="utf-8") as file:
            data = json.load(file)
        if not isinstance(data, dict):
            return sid, None
        return sid, data
    except (OSError, json.JSONDecodeError):
        return sid, None


def story_is_public(data):
    return data.get("meta", {}).get("published") is not False


def rating_summary(story_id, fallback=5):
    connection = get_db()
    try:
        row = connection.execute("""
            SELECT AVG(rating) AS average_rating, COUNT(*) AS rating_count
            FROM story_ratings
            WHERE story_id = ?
        """, (story_id,)).fetchone()

        count = int(row["rating_count"] or 0)
        if count:
            average = round(float(row["average_rating"]), 2)
        else:
            try:
                average = 5.0
            except (TypeError, ValueError):
                average = 5.0

        return {"rating": average, "ratingCount": count}
    finally:
        connection.close()


def api_error(message, status=400):
    return jsonify({"error": message}), status


@app.before_request
def admin_protection():
    # Opt-in for local development; configure ADMIN_PASSWORD on any shared host.
    password = os.environ.get("ADMIN_PASSWORD", "")
    path = request.path
    private = path == "/" or (path.startswith("/api/") and not path.startswith("/api/public/"))
    if private and password and request.method != "OPTIONS":
        auth = request.authorization
        if not auth or not hmac.compare_digest(auth.username or "", os.environ.get("ADMIN_USERNAME", "admin")) or not hmac.compare_digest(auth.password or "", password):
            return "ورود مدیر لازم است", 401, {"WWW-Authenticate": 'Basic realm="Shahrzad Admin"'}

@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type,Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET,POST,DELETE,OPTIONS"
    return response


@app.errorhandler(413)
def file_too_large(_error):
    return api_error("حجم فایل بیش از حد مجاز است (حداکثر ۵۰ مگابایت).", 413)


@app.errorhandler(404)
def not_found(_error):
    return api_error("مسیر یا فایل موردنظر یافت نشد.", 404)


# =========================================================
# Static files
# =========================================================

@app.route("/")
def index():
    index_path = os.path.join(BASE_DIR, "index.html")
    if not os.path.isfile(index_path):
        return api_error("فایل index.html وجود ندارد.", 404)
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/files/assets/<category>/<path:subpath>")
def serve_asset(category, subpath):
    if category not in CATEGORIES:
        return api_error("دسته‌بندی نامعتبر است.", 400)
    return send_from_directory(os.path.join(ASSETS_DIR, category), subpath)


@app.route("/files/audio/<filename>")
def serve_audio(filename):
    return send_from_directory(AUDIO_DIR, secure_filename(filename))


@app.route("/files/covers/<filename>")
def serve_cover(filename):
    return send_from_directory(COVERS_DIR, secure_filename(filename))


# =========================================================
# Asset & folder management
# =========================================================

@app.route("/api/assets", methods=["GET"])
def get_assets():
    result = {}

    for category in CATEGORIES:
        category_path = os.path.join(ASSETS_DIR, category)
        folders = {"root": []}

        for entry in sorted(os.listdir(category_path)):
            full_path = os.path.join(category_path, entry)

            if os.path.isdir(full_path):
                files = []
                for filename in sorted(os.listdir(full_path)):
                    full_file = os.path.join(full_path, filename)
                    if os.path.isfile(full_file) and is_allowed(filename, ALLOWED_IMG):
                        relative = f"{entry}/{filename}"
                        files.append({
                            "filename": filename,
                            "folder": entry,
                            "relativePath": relative,
                            "url": f"/files/assets/{category}/{relative}",
                        })
                folders[entry] = files

            elif os.path.isfile(full_path) and is_allowed(entry, ALLOWED_IMG):
                folders["root"].append({
                    "filename": entry,
                    "folder": "root",
                    "relativePath": entry,
                    "url": f"/files/assets/{category}/{entry}",
                })

        result[category] = folders

    return jsonify(result)


@app.route("/api/folders", methods=["POST"])
def create_folder():
    data = request.get_json(silent=True) or {}
    category = data.get("category")
    folder = safe_folder_name(data.get("folder"))

    if category not in CATEGORIES or not folder or folder == "root":
        return api_error("نام پوشه یا دسته‌بندی نامعتبر است.")

    target = os.path.join(ASSETS_DIR, category, folder)
    os.makedirs(target, exist_ok=True)
    return jsonify({"status": "created", "folder": folder})


@app.route("/api/folders", methods=["DELETE"])
def delete_folder():
    data = request.get_json(silent=True) or {}
    category = data.get("category")
    folder = safe_folder_name(data.get("folder"))

    if category not in CATEGORIES or not folder or folder == "root":
        return api_error("پوشه قابل حذف نیست.")

    target = os.path.join(ASSETS_DIR, category, folder)
    if os.path.isdir(target):
        shutil.rmtree(target)

    return jsonify({"status": "deleted"})


@app.route("/api/upload-asset", methods=["POST"])
def upload_asset():
    category = request.form.get("category")
    folder_value = request.form.get("folder", "root")

    if category not in CATEGORIES:
        return api_error("دسته‌بندی نامعتبر است.")

    if folder_value == "root":
        folder = "root"
        target_dir = os.path.join(ASSETS_DIR, category)
    else:
        folder = safe_folder_name(folder_value)
        if not folder:
            return api_error("نام پوشه نامعتبر است.")
        target_dir = os.path.join(ASSETS_DIR, category, folder)
        os.makedirs(target_dir, exist_ok=True)

    files = request.files.getlist("files")
    if not files:
        return api_error("فایلی انتخاب نشده است.")

    saved = []
    for file in files:
        if not file or not file.filename:
            continue
        if not is_allowed(file.filename, ALLOWED_IMG):
            continue

        filename = secure_filename(file.filename)
        if not filename:
            filename = f"{uuid.uuid4().hex}.png"

        # Avoid overwriting an existing asset accidentally.
        stem, ext = os.path.splitext(filename)
        destination = os.path.join(target_dir, filename)
        if os.path.exists(destination):
            filename = f"{stem}_{uuid.uuid4().hex[:8]}{ext}"
            destination = os.path.join(target_dir, filename)

        file.save(destination)
        relative = filename if folder == "root" else f"{folder}/{filename}"

        saved.append({
            "filename": filename,
            "relativePath": relative,
            "url": f"/files/assets/{category}/{relative}",
        })

    if not saved:
        return api_error("هیچ تصویر مجازی برای آپلود انتخاب نشد.")

    return jsonify({"saved": saved})


@app.route("/api/upload-cover", methods=["POST"])
def upload_cover():
    file = request.files.get("file")
    if not file or not file.filename:
        return api_error("تصویر کاور یافت نشد.")

    if not is_allowed(file.filename, ALLOWED_IMG):
        return api_error("فرمت تصویر مجاز نیست.")

    extension = file.filename.rsplit(".", 1)[1].lower()
    filename = f"cover_{uuid.uuid4().hex[:12]}.{extension}"
    file.save(os.path.join(COVERS_DIR, filename))

    return jsonify({
        "filename": filename,
        "url": f"/files/covers/{filename}",
    })


@app.route("/api/delete-asset", methods=["DELETE"])
def delete_asset():
    data = request.get_json(silent=True) or {}
    category = data.get("category")
    relative = safe_relative_path(data.get("relativePath"))

    if category not in CATEGORIES or not relative:
        return api_error("اطلاعات یا مسیر فایل نامعتبر است.")

    base_dir = os.path.abspath(os.path.join(ASSETS_DIR, category))
    full_path = os.path.abspath(os.path.join(base_dir, relative))

    if os.path.commonpath([base_dir, full_path]) != base_dir:
        return api_error("مسیر غیرمجاز است.", 403)

    if os.path.isfile(full_path):
        os.remove(full_path)

    return jsonify({"status": "deleted"})


# =========================================================
# Audio
# =========================================================

@app.route("/api/audio", methods=["GET"])
def list_audio():
    files = [
        {"filename": filename, "url": f"/files/audio/{filename}"}
        for filename in sorted(os.listdir(AUDIO_DIR))
        if os.path.isfile(os.path.join(AUDIO_DIR, filename))
        and is_allowed(filename, ALLOWED_AUDIO)
    ]
    return jsonify(files)


@app.route("/api/upload-audio", methods=["POST"])
def upload_audio():
    file = request.files.get("file")
    if not file or not file.filename:
        return api_error("فایل صوتی یافت نشد.")

    if not is_allowed(file.filename, ALLOWED_AUDIO):
        return api_error("فرمت صوتی مجاز نیست (mp3, wav, ogg, m4a).")

    filename = secure_filename(file.filename)
    if not filename:
        filename = f"audio_{uuid.uuid4().hex[:10]}.mp3"

    stem, extension = os.path.splitext(filename)
    if os.path.exists(os.path.join(AUDIO_DIR, filename)):
        filename = f"{stem}_{uuid.uuid4().hex[:8]}{extension}"

    file.save(os.path.join(AUDIO_DIR, filename))
    return jsonify({
        "filename": filename,
        "url": f"/files/audio/{filename}",
    })


# =========================================================
# Story management API (admin/editor)
# =========================================================

@app.route("/api/stories", methods=["GET"])
def list_stories():
    stories = []

    for filename in sorted(os.listdir(STORIES_DIR)):
        if not filename.endswith(".json"):
            continue

        story_id = filename[:-5]
        _sid, data = load_story_file(story_id)
        if data is None:
            continue

        meta = data.get("meta", {})
        cover_file = meta.get("coverFile", "")
        cover_url = (
            absolute_url(f"/files/covers/{cover_file}")
            if cover_file
            else absolute_url(meta.get("coverUrl", ""))
        )

        summary = rating_summary(story_id)
        stories.append({
            "id": meta.get("id", story_id),
            "title": meta.get("title", "بدون عنوان"),
            "subtitle": meta.get("subtitle", ""),
            "genreId": meta.get("genreId", "fantasy"),
            "author": meta.get("author", "شهرزاد"),
            "description": meta.get("description", ""),
            "rating": summary["rating"],
            "ratingCount": summary["ratingCount"],
            "coverUrl": cover_url,
            "published": meta.get("published") is not False,
            "isFeatured": bool(meta.get("isFeatured", False)),
            "updatedAt": meta.get("updatedAt", ""),
            "nodeCount": len(data.get("nodes", [])),
        })

    return jsonify(stories)


@app.route("/api/stories/<story_id>", methods=["GET"])
def get_story(story_id):
    sid, data = load_story_file(story_id)
    if not sid:
        return api_error("شناسه داستان نامعتبر است.")
    if data is None:
        return api_error("داستان یافت نشد.", 404)
    return jsonify(data)


@app.route("/api/stories/<story_id>", methods=["POST"])
def save_story(story_id):
    sid = safe_id(story_id)
    data = request.get_json(silent=True)

    if not sid:
        return api_error("شناسه داستان نامعتبر است.")
    if not isinstance(data, dict):
        return api_error("بدنه درخواست باید یک JSON معتبر باشد.")

    meta = data.setdefault("meta", {})
    if not isinstance(meta, dict):
        return api_error("ساختار meta داستان نامعتبر است.")

    meta["id"] = sid
    meta["updatedAt"] = utc_now()

    with db_lock:
        _, previous = load_story_file(sid)
        try:
            meta["version"] = int((previous or {}).get("meta", {}).get("version", 0)) + 1
        except (TypeError, ValueError):
            meta["version"] = 1

        chapters = data.get("chapters", [])
        if not isinstance(chapters, list):
            return api_error("ساختار فصل‌ها نامعتبر است.")
        ids = set()
        for chapter in chapters:
            if not isinstance(chapter, dict):
                return api_error("ساختار فصل نامعتبر است.")
            cid = chapter.get("id")
            if not isinstance(cid, str) or not cid or safe_id(cid) != cid or cid in ids:
                return api_error("شناسه فصل تکراری یا نامعتبر است.")
            ids.add(cid)
            cost = chapter.get("unlockCost", 0)
            if isinstance(cost, bool) or not isinstance(cost, int) or cost < 0:
                return api_error("هزینه فصل باید عدد صحیح نامنفی باشد.")
            if not isinstance(chapter.get("nodes", []), list):
                return api_error("گره‌های فصل باید آرایه باشند.")
            for node in chapter.get("nodes", []):
                if not isinstance(node, dict) or not isinstance(node.get("id"), str) or not re.fullmatch(r"[A-Za-z0-9_.-]+", node["id"]):
                    return api_error("شناسه گره نامعتبر است.")
                choices = node.get("choices", [])
                if not isinstance(choices, list) or any(not isinstance(c, dict) or not isinstance(c.get("id"), str) or not re.fullmatch(r"[A-Za-z0-9_.-]+", c["id"]) for c in choices):
                    return api_error("شناسه انتخاب نامعتبر است.")
        if not isinstance(data.get("nodes", []), list):
            return api_error("فیلد nodes باید آرایه باشد.")

        path = os.path.join(STORIES_DIR, f"{sid}.json")
        temporary_path = path + "." + uuid.uuid4().hex + ".tmp"

        # Atomic replace prevents a partially written JSON file.
        with open(temporary_path, "w", encoding="utf-8") as file:
            json.dump(data, file, ensure_ascii=False, indent=2)
        os.replace(temporary_path, path)

    return jsonify({
        "status": "saved",
        "id": sid,
        "version": meta["version"],
        "updatedAt": meta["updatedAt"],
    })


@app.route("/api/stories/<story_id>", methods=["DELETE"])
def delete_story(story_id):
    sid = safe_id(story_id)
    if not sid:
        return api_error("شناسه داستان نامعتبر است.")

    path = os.path.join(STORIES_DIR, f"{sid}.json")
    if os.path.isfile(path):
        os.remove(path)

    # Also remove votes belonging to the deleted story.
    with db_lock:
        connection = get_db()
        try:
            connection.execute("DELETE FROM story_ratings WHERE story_id = ?", (sid,))
            connection.execute("DELETE FROM story_comments WHERE story_id = ?", (sid,))
            connection.commit()
        finally:
            connection.close()

    return jsonify({"status": "deleted", "id": sid})


# =========================================================
# Public story list for the mobile app
# =========================================================

@app.route("/api/public/stories", methods=["GET"])
def public_stories():
    result = []

    for filename in sorted(os.listdir(STORIES_DIR)):
        if not filename.endswith(".json"):
            continue

        story_id = filename[:-5]
        _sid, data = load_story_file(story_id)
        if data is None:
            continue

        meta = data.get("meta", {})
        if not story_is_public(data):
            continue

        cover_file = meta.get("coverFile", "")
        if cover_file:
            cover = absolute_url(f"/files/covers/{secure_filename(cover_file)}")
        else:
            cover = absolute_url(meta.get("coverUrl", ""))

        summary = rating_summary(story_id)

        result.append({
            "id": meta.get("id", story_id),
            "title": meta.get("title", "داستان بدون عنوان"),
            "subtitle": meta.get("subtitle", "ماجرای تعاملی شهرزاد"),
            "description": meta.get(
                "description",
                "وارد این ماجرا شو و سرنوشت شخصیت‌ها را با انتخاب‌های خودت تغییر بده.",
            ),
            "author": meta.get("author", "شهرزاد"),
            "genreId": meta.get("genreId", "fantasy"),
            "rating": summary["rating"],
            "ratingCount": summary["ratingCount"],
            "isFeatured": bool(meta.get("isFeatured", False)),
            "unlockCost": int(meta.get("unlockCost", 0) or 0),
            "cover": cover,
            "chapters": len(chapter_list(data)),
            "nodeCount": len(data.get("nodes", [])),
            "version": int(meta.get("version", 1) or 1),
            "updatedAt": meta.get("updatedAt", ""),
        })

    # Featured story first, then title for stable ordering.
    result.sort(key=lambda item: (not item["isFeatured"], item["title"]))
    return jsonify(result)


# =========================================================
# Online rating API
# =========================================================

@app.route("/api/public/stories/<story_id>/rating", methods=["GET"])
def get_story_rating(story_id):
    sid, data = load_story_file(story_id)
    if not sid:
        return api_error("شناسه داستان نامعتبر است.")
    if data is None or not story_is_public(data):
        return api_error("داستان یافت نشد.", 404)

    meta = data.get("meta", {})
    summary = rating_summary(sid)

    user_id = str(request.args.get("userId", "")).strip()
    if len(user_id) > 128:
        return api_error("شناسه کاربر نامعتبر است.")

    my_rating = None
    if user_id:
        connection = get_db()
        try:
            row = connection.execute("""
                SELECT rating FROM story_ratings
                WHERE story_id = ? AND user_id = ?
            """, (sid, user_id)).fetchone()
            if row:
                my_rating = int(row["rating"])
        finally:
            connection.close()

    return jsonify({
        "storyId": sid,
        "rating": summary["rating"],
        "ratingCount": summary["ratingCount"],
        "myRating": my_rating,
    })


@app.route("/api/public/stories/<story_id>/rating", methods=["POST"])
def submit_story_rating(story_id):
    sid, data = load_story_file(story_id)
    if not sid:
        return api_error("شناسه داستان نامعتبر است.")
    if data is None or not story_is_public(data):
        return api_error("داستان یافت نشد.", 404)

    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return api_error("بدنه درخواست معتبر نیست.")
    user_id = str(payload.get("userId", "")).strip()
    rating_value = payload.get("rating")

    if not user_id or len(user_id) > 128:
        return api_error("شناسه کاربر الزامی یا نامعتبر است.")

    # Do not silently accept 3.5, "5", True, etc.
    if isinstance(rating_value, bool) or not isinstance(rating_value, int):
        return api_error("امتیاز باید عدد صحیح بین ۱ تا ۵ باشد.")
    if rating_value < 1 or rating_value > 5:
        return api_error("امتیاز باید بین ۱ تا ۵ باشد.")

    now = utc_now()

    with db_lock:
        connection = get_db()
        try:
            connection.execute("""
                INSERT INTO story_ratings
                    (story_id, user_id, rating, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(story_id, user_id)
                DO UPDATE SET
                    rating = excluded.rating,
                    updated_at = excluded.updated_at
            """, (sid, user_id, rating_value, now, now))
            connection.commit()
        finally:
            connection.close()

    summary = rating_summary(sid)

    return jsonify({
        "status": "saved",
        "storyId": sid,
        "myRating": rating_value,
        "rating": summary["rating"],
        "ratingCount": summary["ratingCount"],
    })


# =========================================================
# Public story package for the reader
# =========================================================

@app.route("/api/public/stories/<story_id>/package", methods=["GET"])
def public_story_package(story_id):
    sid, data = load_story_file(story_id)
    if not sid:
        return api_error("شناسه داستان نامعتبر است.")
    if data is None or not story_is_public(data):
        return api_error("داستان یافت نشد.", 404)

    chapter_id = request.args.get("chapterId")
    if chapter_id:
        chapter = next((c for c in chapter_list(data) if c["id"] == chapter_id), None)
        if not chapter:
            return api_error("فصل یافت نشد.", 404)
        data = {**data, **chapter, "meta": data.get("meta", {})}
    elif data.get("chapters"):
        return api_error("شناسه فصل الزامی است.")
    base_url = ""
    nodes = data.get("nodes", [])
    audio = data.get("audio") or {}

    if not isinstance(nodes, list) or not nodes or any(not isinstance(n, dict) for n in nodes):
        return api_error("این فصل گره معتبری ندارد.", 422)
    ids = [n.get("id") for n in nodes]
    if any(not isinstance(i, str) or not i for i in ids) or len(ids) != len(set(ids)):
        return api_error("شناسه گره‌ها نامعتبر یا تکراری است.", 422)
    start_id = data.get("startNodeId") or next((n["id"] for n in nodes if n.get("type") == "start"), None)
    if start_id not in ids:
        return api_error("گره شروع فصل وجود ندارد.", 422)
    for n in nodes:
        choices = n.get("choices", [])
        if not isinstance(choices, list):
            return api_error("ساختار انتخاب‌ها نامعتبر است.", 422)
        if n.get("type") != "end":
            if choices:
                for choice in choices:
                    if not isinstance(choice, dict) or choice.get("targetNodeId") not in ids:
                        return api_error("مقصد یکی از انتخاب‌ها متصل نیست.", 422)
                    cost = choice.get("diamondCost", 0)
                    if isinstance(cost, bool) or not isinstance(cost, int) or cost < 0:
                        return api_error("هزینه انتخاب باید عدد صحیح نامنفی باشد.", 422)
            elif n.get("nextNodeId") not in ids:
                return api_error("مسیر یکی از صحنه‌ها به گره بعدی متصل نیست.", 422)
        for field, category in (("sceneBgPath", "scene_bgs"), ("characterPath", "characters"), ("charBgPath", "char_bgs")):
            raw = n.get(field)
            if raw:
                path = safe_relative_path(raw)
                if not path or path.replace(os.sep, "/") != raw or not os.path.isfile(os.path.join(ASSETS_DIR, category, path)):
                    return api_error("تصویر صحنه یافت نشد: " + str(raw)[:120], 422)
    if audio.get("filename"):
        audio_file = str(audio.get("filename"))
        if secure_filename(audio_file) != audio_file or not is_allowed(audio_file, ALLOWED_AUDIO) or not os.path.isfile(os.path.join(AUDIO_DIR, audio_file)):
            return api_error("فایل موسیقی فصل یافت نشد.", 422)

    assets_to_download = []
    seen = set()

    def add_asset(key, url):
        if key and key not in seen:
            seen.add(key)
            assets_to_download.append({"key": key, "url": url})

    for node in nodes:
        if not isinstance(node, dict):
            continue

        scene_path = safe_relative_path(node.get("sceneBgPath"))
        if scene_path:
            normalized = scene_path.replace(os.sep, "/")
            add_asset(
                f"scene_bgs/{normalized}",
                f"{base_url}/files/assets/scene_bgs/{normalized}",
            )

        if node.get("positionMode") != "center":
            character_path = safe_relative_path(node.get("characterPath"))
            if character_path:
                normalized = character_path.replace(os.sep, "/")
                add_asset(
                    f"characters/{normalized}",
                    f"{base_url}/files/assets/characters/{normalized}",
                )

            char_bg_path = safe_relative_path(node.get("charBgPath"))
            if char_bg_path:
                normalized = char_bg_path.replace(os.sep, "/")
                add_asset(
                    f"char_bgs/{normalized}",
                    f"{base_url}/files/assets/char_bgs/{normalized}",
                )

    audio_payload = None
    audio_filename = secure_filename(str(audio.get("filename", "")))
    if audio_filename and is_allowed(audio_filename, ALLOWED_AUDIO):
        audio_payload = {
            "key": f"audio/{audio_filename}",
            "filename": audio_filename,
            "url": f"{base_url}/files/audio/{audio_filename}",
            "startSec": float(audio.get("startSec", 0) or 0),
            "endSec": float(audio.get("endSec", 0) or 0),
        }
        add_asset(audio_payload["key"], audio_payload["url"])

    return jsonify({
        "meta": data.get("meta", {}),
        "chapterId": chapter_id,
        "settings": data.get(
            "settings",
            {"charLimits": {"right": 190, "left": 190, "center": 280}},
        ),
        "audio": audio_payload,
        "assets": assets_to_download,
        "startNodeId": start_id,
        "endNodeId": data.get("endNodeId", "node_end"),
        "nodes": nodes,
    })



def chapter_list(data):
    chapters = data.get("chapters")
    if isinstance(chapters, list) and chapters:
        return [c for c in chapters if isinstance(c, dict) and c.get("id") and c.get("published") is not False]
    # Compatibility for stories created before chapters were added.
    if data.get("nodes"):
        return [{"id": "chapter_1", "title": "فصل اول", "description": "", "unlockCost": 0,
                 "nodes": data.get("nodes", []), "settings": data.get("settings", {}),
                 "audio": data.get("audio", {}), "startNodeId": data.get("startNodeId", "node_start")}]
    return []

@app.route("/api/public/stories/<story_id>", methods=["GET"])
def public_story_detail(story_id):
    sid, data = load_story_file(story_id)
    if data is None or not story_is_public(data):
        return api_error("داستان یافت نشد.", 404)
    meta = data.get("meta", {})
    cover = absolute_url("/files/covers/" + secure_filename(meta["coverFile"])) if meta.get("coverFile") else absolute_url(meta.get("coverUrl", ""))
    chapters = [{"id": c["id"], "title": c.get("title", "فصل"),
                 "description": c.get("description", ""), "unlockCost": c.get("unlockCost", 0)} for c in chapter_list(data)]
    return jsonify({"id": sid, "title": meta.get("title", "داستان بدون عنوان"),
        "description": meta.get("description", ""), "subtitle": meta.get("subtitle", ""),
        "author": meta.get("author", "شهرزاد"), "genreId": meta.get("genreId", "fantasy"),
        "cover": cover, "version": meta.get("version", 1), "chapters": chapters, **rating_summary(sid)})

@app.route("/api/public/stories/<story_id>/comments", methods=["GET", "POST"])
def story_comments(story_id):
    sid, data = load_story_file(story_id)
    if data is None or not story_is_public(data):
        return api_error("داستان یافت نشد.", 404)
    if request.method == "POST":
        payload = request.get_json(silent=True) or {}
        if not isinstance(payload, dict):
            return api_error("درخواست نامعتبر است.")
        user = payload.get("userId", "")
        name = payload.get("displayName", "بازیکن")
        body = payload.get("text", "")
        if not all(isinstance(x, str) for x in (user, name, body)) or not user.strip() or len(user) > 128 or not body.strip() or len(body) > 1000 or len(name) > 80:
            return api_error("نام، شناسه یا متن نظر نامعتبر است.")
        with db_lock:
            conn = get_db()
            try:
                conn.execute("INSERT INTO story_comments VALUES (?, ?, ?, ?, ?, ?)",
                    (uuid.uuid4().hex, sid, user.strip(), name.strip() or "بازیکن", body.strip(), utc_now()))
                conn.commit()
            finally: conn.close()
    conn = get_db()
    try:
        rows = conn.execute("SELECT id, display_name, body, created_at FROM story_comments WHERE story_id=? ORDER BY created_at DESC LIMIT 100", (sid,)).fetchall()
        return jsonify([{"id": r["id"], "displayName": r["display_name"], "text": r["body"], "createdAt": r["created_at"]} for r in rows])
    finally: conn.close()

# =========================================================
# Run
# =========================================================

if __name__ == "__main__":
    # For local development only. Use a production WSGI server in deployment.
    app.run(host="0.0.0.0", port=5000, debug=False)