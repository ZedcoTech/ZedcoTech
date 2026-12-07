import os
import json
import uuid
import shutil
import hashlib
import secrets
from datetime import datetime
from flask import Flask, request, jsonify, send_from_directory
from werkzeug.utils import secure_filename

app = Flask(__name__)

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'server_data')
ASSETS_DIR = os.path.join(DATA_DIR, 'assets')
STORIES_DIR = os.path.join(DATA_DIR, 'stories')
AUDIO_DIR = os.path.join(DATA_DIR, 'audio')
COVERS_DIR = os.path.join(DATA_DIR, 'covers')
USERS_FILE = os.path.join(DATA_DIR, 'users.json')
TOKENS_FILE = os.path.join(DATA_DIR, 'admin_tokens.json')

# ⚠️ یوزر و پسورد پنل ادمین — قبل از آپلود حتماً عوضشان کن
ADMIN_USERNAME = 'admin'
ADMIN_PASSWORD = 'Shahrzad@2024'

CATEGORIES = ['characters', 'char_bgs', 'scene_bgs']

for cat in CATEGORIES:
    os.makedirs(os.path.join(ASSETS_DIR, cat), exist_ok=True)
os.makedirs(STORIES_DIR, exist_ok=True)
os.makedirs(AUDIO_DIR, exist_ok=True)
os.makedirs(COVERS_DIR, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

ALLOWED_IMG = {'png', 'jpg', 'jpeg', 'webp'}
ALLOWED_AUDIO = {'mp3', 'wav', 'ogg', 'm4a'}

GENRES = ['romance', 'crime', 'fantasy', 'horror', 'history', 'action']


@app.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type,Authorization,X-Admin-Token'
    response.headers['Access-Control-Allow-Methods'] = 'GET,POST,DELETE,OPTIONS'
    return response


def is_allowed(filename, allowed_set):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_set


def safe_folder_name(name):
    cleaned = secure_filename(name.strip())
    return cleaned if cleaned else 'default'


# ==========================================
# ابزارهای ذخیره‌سازی JSON
# ==========================================
def load_json(path, default):
    try:
        with open(path, 'r', encoding='utf-8') as fp:
            return json.load(fp)
    except Exception:
        return default


def save_json(path, data):
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as fp:
        json.dump(data, fp, ensure_ascii=False, indent=2)
    os.replace(tmp, path)


def hash_password(password, salt=None):
    if salt is None:
        salt = secrets.token_hex(16)
    h = hashlib.sha256((salt + password).encode('utf-8')).hexdigest()
    return salt, h


# ==========================================
# احراز هویت ادمین (قفل پنل)
# ==========================================
def load_tokens():
    return load_json(TOKENS_FILE, [])


def admin_token_valid():
    token = request.headers.get('X-Admin-Token', '')
    if not token:
        return False
    return token in load_tokens()


def require_admin():
    if not admin_token_valid():
        return jsonify({'error': 'دسترسی غیرمجاز — ابتدا وارد پنل ادمین شوید'}), 401
    return None


@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    data = request.json or {}
    if data.get('username') == ADMIN_USERNAME and data.get('password') == ADMIN_PASSWORD:
        tokens = load_tokens()
        token = uuid.uuid4().hex
        tokens.append(token)
        if len(tokens) > 20:
            tokens = tokens[-20:]
        save_json(TOKENS_FILE, tokens)
        return jsonify({'token': token})
    return jsonify({'error': 'نام کاربری یا رمز عبور اشتباه است'}), 401


@app.route('/api/admin/check', methods=['GET'])
def admin_check():
    guard = require_admin()
    if guard:
        return guard
    return jsonify({'ok': True})


@app.route('/api/admin/stats', methods=['GET'])
def admin_stats():
    guard = require_admin()
    if guard:
        return guard
    users = load_json(USERS_FILE, {})
    total_nodes = 0
    total_chapters = 0
    published = 0
    for fname in os.listdir(STORIES_DIR):
        if not fname.endswith('.json'):
            continue
        data = load_json(os.path.join(STORIES_DIR, fname), {})
        total_nodes += len(data.get('nodes', []))
        total_chapters += len(data.get('meta', {}).get('chapters', []))
        if data.get('meta', {}).get('published', True):
            published += 1
    return jsonify({
        'storyCount': len([f for f in os.listdir(STORIES_DIR) if f.endswith('.json')]),
        'publishedCount': published,
        'nodeCount': total_nodes,
        'chapterCount': total_chapters,
        'userCount': len(users),
        'audioCount': len([f for f in os.listdir(AUDIO_DIR) if is_allowed(f, ALLOWED_AUDIO)]),
        'coverCount': len(os.listdir(COVERS_DIR)),
    })


# ==========================================
# حساب کاربری آنلاین (ثبت‌نام / ورود)
# ==========================================
def load_users():
    return load_json(USERS_FILE, {})


def save_users(users):
    save_json(USERS_FILE, users)


def public_user(u):
    return {
        'username': u['username'],
        'displayName': u.get('displayName', u['username']),
        'avatarUri': u.get('avatarUri'),
        'diamonds': u.get('diamonds', 50),
        'joinedAt': u.get('joinedAt', 0),
        'savedStoryIds': u.get('savedStoryIds', []),
        'readingStoryIds': u.get('readingStoryIds', []),
        'finishedStoryIds': u.get('finishedStoryIds', []),
        'finishedChapters': u.get('finishedChapters', {}),
        'unlockedChapters': u.get('unlockedChapters', {}),
        'ratings': u.get('ratings', {}),
        'settings': u.get('settings', {'notifications': True, 'darkMode': False, 'music': True}),
    }


def find_user_by_header():
    username = request.headers.get('X-User', '')
    if not username:
        return None
    users = load_users()
    return users.get(username.lower())


@app.route('/api/auth/register', methods=['POST'])
def auth_register():
    data = request.json or {}
    username = (data.get('username') or '').strip().lower()
    password = data.get('password') or ''
    if not username or not (3 <= len(username) <= 20) or not username.isalnum():
        return jsonify({'error': 'شناسه بازیکن باید ۳ تا ۲۰ کاراکتر انگلیسی/عدد باشد'}), 400
    if len(password) < 4:
        return jsonify({'error': 'رمز عبور باید حداقل ۴ کاراکتر باشد'}), 400

    users = load_users()
    if username in users:
        return jsonify({'error': 'این شناسه قبلاً ثبت شده است — وارد شوید'}), 409

    salt, ph = hash_password(password)
    users[username] = {
        'username': username,
        'salt': salt,
        'passwordHash': ph,
        'displayName': data.get('displayName') or username,
        'avatarUri': None,
        'diamonds': 50,
        'joinedAt': int(datetime.utcnow().timestamp() * 1000),
        'savedStoryIds': [],
        'readingStoryIds': [],
        'finishedStoryIds': [],
        'finishedChapters': {},
        'unlockedChapters': {},
        'ratings': {},
        'settings': {'notifications': True, 'darkMode': False, 'music': True},
    }
    save_users(users)
    return jsonify({'user': public_user(users[username])})


@app.route('/api/auth/login', methods=['POST'])
def auth_login():
    data = request.json or {}
    username = (data.get('username') or '').strip().lower()
    password = data.get('password') or ''
    users = load_users()
    u = users.get(username)
    if not u:
        return jsonify({'error': 'حسابی با این شناسه پیدا نشد'}), 404
    _, ph = hash_password(password, u.get('salt', ''))
    if ph != u.get('passwordHash'):
        return jsonify({'error': 'رمز عبور اشتباه است'}), 401
    return jsonify({'user': public_user(u)})


@app.route('/api/users/<username>', methods=['GET'])
def get_user(username):
    users = load_users()
    u = users.get(username.lower())
    if not u:
        return jsonify({'error': 'کاربر یافت نشد'}), 404
    return jsonify(public_user(u))


@app.route('/api/users/<username>/update', methods=['POST'])
def update_user(username):
    users = load_users()
    u = users.get(username.lower())
    if not u:
        return jsonify({'error': 'کاربر یافت نشد'}), 404
    data = request.json or {}
    if 'displayName' in data:
        u['displayName'] = data['displayName'] or u['username']
    if 'avatarUri' in data:
        u['avatarUri'] = data['avatarUri']
    if 'settings' in data and isinstance(data['settings'], dict):
        u['settings'] = {**u.get('settings', {}), **data['settings']}
    if 'savedStoryIds' in data:
        u['savedStoryIds'] = data['savedStoryIds']
    if 'readingStoryIds' in data:
        u['readingStoryIds'] = data['readingStoryIds']
    if 'finishedStoryIds' in data:
        u['finishedStoryIds'] = data['finishedStoryIds']
    save_users(users)
    return jsonify(public_user(u))


# --- خرید فصل با الماس (هزینه سمت سرور کنترل می‌شود) ---
@app.route('/api/users/<username>/purchase', methods=['POST'])
def purchase_chapter(username):
    users = load_users()
    u = users.get(username.lower())
    if not u:
        return jsonify({'error': 'کاربر یافت نشد'}), 404
    data = request.json or {}
    story_id = data.get('storyId', '')
    chapter_id = data.get('chapterId', '')

    story = load_json(os.path.join(STORIES_DIR, f"{secure_filename(story_id)}.json"), None)
    if not story:
        return jsonify({'error': 'داستان یافت نشد'}), 404

    chapters = story.get('meta', {}).get('chapters', [])
    ch = next((c for c in chapters if c.get('id') == chapter_id), None)
    if not ch:
        return jsonify({'error': 'فصل یافت نشد'}), 404

    cost = int(ch.get('unlockCost', 0) or 0)
    unlocked = u.setdefault('unlockedChapters', {}).setdefault(story_id, [])
    if chapter_id in unlocked:
        return jsonify(public_user(u))

    if u.get('diamonds', 0) < cost:
        return jsonify({'error': f'الماس کافی نداری — این فصل {cost} الماس نیاز دارد'}), 402

    u['diamonds'] = u.get('diamonds', 0) - cost
    unlocked.append(chapter_id)
    save_users(users)
    return jsonify(public_user(u))


# --- ثبت اتمام فصل (فصل بعدی را باز می‌کند) ---
@app.route('/api/users/<username>/progress', methods=['POST'])
def chapter_progress(username):
    users = load_users()
    u = users.get(username.lower())
    if not u:
        return jsonify({'error': 'کاربر یافت نشد'}), 404
    data = request.json or {}
    story_id = data.get('storyId', '')
    chapter_id = data.get('chapterId', '')

    finished = u.setdefault('finishedChapters', {}).setdefault(story_id, [])
    if chapter_id not in finished:
        finished.append(chapter_id)

    unlocked = u.setdefault('unlockedChapters', {}).setdefault(story_id, [])
    if chapter_id not in unlocked:
        unlocked.append(chapter_id)

    chapters = load_json(os.path.join(STORIES_DIR, f"{secure_filename(story_id)}.json"), {}).get('meta', {}).get('chapters', [])
    if chapters and all(c.get('id') in finished for c in chapters):
        if story_id not in u.get('finishedStoryIds', []):
            u.setdefault('finishedStoryIds', []).append(story_id)
        u['diamonds'] = u.get('diamonds', 0) + 5  # پاداش اتمام داستان
    if story_id not in u.get('readingStoryIds', []):
        u.setdefault('readingStoryIds', []).append(story_id)

    save_users(users)
    return jsonify(public_user(u))


# --- امتیاز دادن به داستان ---
@app.route('/api/users/<username>/rate', methods=['POST'])
def rate_story(username):
    users = load_users()
    u = users.get(username.lower())
    if not u:
        return jsonify({'error': 'کاربر یافت نشد'}), 404
    data = request.json or {}
    story_id = str(data.get('storyId', ''))
    rating = max(1, min(5, int(data.get('rating', 5))))
    u.setdefault('ratings', {})[story_id] = rating
    save_users(users)
    update_story_rating(story_id)
    return jsonify(public_user(u))


def update_story_rating(story_id):
    """میانگین امتیاز همه کاربران را در متای داستان ذخیره می‌کند"""
    fpath = os.path.join(STORIES_DIR, f"{secure_filename(story_id)}.json")
    if not os.path.exists(fpath):
        return
    story = load_json(fpath, None)
    if not story:
        return
    users = load_users()
    vals = [u.get('ratings', {}).get(story_id) for u in users.values()]
    vals = [v for v in vals if v]
    if vals:
        story.setdefault('meta', {})['rating'] = round(sum(vals) / len(vals), 1)
        story['meta']['ratingCount'] = len(vals)
        save_json(fpath, story)


# --- نظرات داستان ---
def comments_path(story_id):
    return os.path.join(STORIES_DIR, f"comments_{secure_filename(story_id)}.json")


@app.route('/api/public/stories/<story_id>/comments', methods=['GET'])
def get_comments(story_id):
    return jsonify(load_json(comments_path(story_id), []))


@app.route('/api/public/stories/<story_id>/comments', methods=['POST'])
def add_comment(story_id):
    data = request.json or {}
    text = (data.get('text') or '').strip()
    if not text:
        return jsonify({'error': 'متن خالی است'}), 400
    comments = load_json(comments_path(story_id), [])
    comments.insert(0, {
        'id': uuid.uuid4().hex[:10],
        'username': data.get('username', 'بازیکن'),
        'avatarUri': data.get('avatarUri'),
        'text': text[:500],
        'at': int(datetime.utcnow().timestamp() * 1000),
    })
    comments = comments[:100]
    save_json(comments_path(story_id), comments)
    return jsonify(comments)


@app.route('/')
def index():
    return send_from_directory(BASE_DIR, 'index.html')


# ==========================================
# مدیریت پوشه‌ها و فایل‌های گرافیکی (ادمین)
# ==========================================
@app.route('/files/assets/<category>/<path:subpath>')
def serve_asset(category, subpath):
    if category not in CATEGORIES:
        return jsonify({'error': 'Invalid category'}), 400
    return send_from_directory(os.path.join(ASSETS_DIR, category), subpath)


@app.route('/files/audio/<filename>')
def serve_audio(filename):
    return send_from_directory(AUDIO_DIR, secure_filename(filename))


@app.route('/files/covers/<filename>')
def serve_cover(filename):
    return send_from_directory(COVERS_DIR, secure_filename(filename))


@app.route('/api/assets', methods=['GET'])
def get_assets():
    result = {}
    for cat in CATEGORIES:
        cat_path = os.path.join(ASSETS_DIR, cat)
        folders = {'root': []}
        for entry in sorted(os.listdir(cat_path)):
            full_path = os.path.join(cat_path, entry)
            if os.path.isdir(full_path):
                files = []
                for f in sorted(os.listdir(full_path)):
                    if is_allowed(f, ALLOWED_IMG):
                        files.append({
                            'filename': f,
                            'folder': entry,
                            'relativePath': f"{entry}/{f}",
                            'url': f"/files/assets/{cat}/{entry}/{f}"
                        })
                folders[entry] = files
            elif is_allowed(entry, ALLOWED_IMG):
                folders['root'].append({
                    'filename': entry,
                    'folder': 'root',
                    'relativePath': entry,
                    'url': f"/files/assets/{cat}/{entry}"
                })
        result[cat] = folders
    return jsonify(result)


@app.route('/api/folders', methods=['POST'])
def create_folder():
    guard = require_admin()
    if guard:
        return guard
    data = request.json or {}
    category = data.get('category')
    folder = safe_folder_name(data.get('folder', ''))
    if category not in CATEGORIES or folder == 'root':
        return jsonify({'error': 'نام پوشه یا دسته‌بندی نامعتبر است'}), 400
    os.makedirs(os.path.join(ASSETS_DIR, category, folder), exist_ok=True)
    return jsonify({'status': 'created', 'folder': folder})


@app.route('/api/folders', methods=['DELETE'])
def delete_folder():
    guard = require_admin()
    if guard:
        return guard
    data = request.json or {}
    category = data.get('category')
    folder = safe_folder_name(data.get('folder', ''))
    if category not in CATEGORIES or folder == 'root':
        return jsonify({'error': 'پوشه قابل حذف نیست'}), 400
    target = os.path.join(ASSETS_DIR, category, folder)
    if os.path.exists(target):
        shutil.rmtree(target)
    return jsonify({'status': 'deleted'})


@app.route('/api/upload-asset', methods=['POST'])
def upload_asset():
    guard = require_admin()
    if guard:
        return guard
    category = request.form.get('category')
    folder = request.form.get('folder', 'root')
    if category not in CATEGORIES:
        return jsonify({'error': 'دسته‌بندی نامعتبر'}), 400

    files = request.files.getlist('files')
    if not files:
        return jsonify({'error': 'فایلی انتخاب نشده است'}), 400

    target_dir = os.path.join(ASSETS_DIR, category)
    if folder and folder != 'root':
        target_dir = os.path.join(target_dir, safe_folder_name(folder))
        os.makedirs(target_dir, exist_ok=True)

    saved = []
    for f in files:
        if f and is_allowed(f.filename, ALLOWED_IMG):
            fname = secure_filename(f.filename)
            if not fname:
                fname = f"{uuid.uuid4().hex[:8]}.png"
            f.save(os.path.join(target_dir, fname))
            rel = fname if folder == 'root' else f"{safe_folder_name(folder)}/{fname}"
            saved.append({'filename': fname, 'relativePath': rel, 'url': f"/files/assets/{category}/{rel}"})

    return jsonify({'saved': saved})


@app.route('/api/upload-cover', methods=['POST'])
def upload_cover():
    guard = require_admin()
    if guard:
        return guard
    if 'file' not in request.files:
        return jsonify({'error': 'تصویر کاور یافت نشد'}), 400
    f = request.files['file']
    if not is_allowed(f.filename, ALLOWED_IMG):
        return jsonify({'error': 'فرمت تصویر مجاز نیست'}), 400
    ext = f.filename.rsplit('.', 1)[1].lower()
    fname = f"cover_{uuid.uuid4().hex[:10]}.{ext}"
    f.save(os.path.join(COVERS_DIR, fname))
    return jsonify({'filename': fname, 'url': f"/files/covers/{fname}"})


@app.route('/api/delete-asset', methods=['DELETE'])
def delete_asset():
    guard = require_admin()
    if guard:
        return guard
    data = request.json or {}
    category = data.get('category')
    rel_path = data.get('relativePath', '')
    if category not in CATEGORIES or not rel_path:
        return jsonify({'error': 'اطلاعات ناقص'}), 400

    full_path = os.path.abspath(os.path.join(ASSETS_DIR, category, rel_path))
    base_cat = os.path.abspath(os.path.join(ASSETS_DIR, category))
    if not full_path.startswith(base_cat):
        return jsonify({'error': 'مسیر غیرمجاز'}), 403

    if os.path.exists(full_path):
        os.remove(full_path)
    return jsonify({'status': 'deleted'})


# ==========================================
# موزیک داستان
# ==========================================
@app.route('/api/audio', methods=['GET'])
def list_audio():
    guard = require_admin()
    if guard:
        return guard
    files = [
        {'filename': f, 'url': f"/files/audio/{f}"}
        for f in sorted(os.listdir(AUDIO_DIR))
        if is_allowed(f, ALLOWED_AUDIO)
    ]
    return jsonify(files)


@app.route('/api/upload-audio', methods=['POST'])
def upload_audio():
    guard = require_admin()
    if guard:
        return guard
    if 'file' not in request.files:
        return jsonify({'error': 'فایل صوتی یافت نشد'}), 400
    f = request.files['file']
    if not is_allowed(f.filename, ALLOWED_AUDIO):
        return jsonify({'error': 'فرمت صوتی مجاز نیست (mp3, wav, ogg)'}), 400
    fname = secure_filename(f.filename) or f"bgm_{uuid.uuid4().hex[:6]}.mp3"
    f.save(os.path.join(AUDIO_DIR, fname))
    return jsonify({'filename': fname, 'url': f"/files/audio/{fname}"})


# ==========================================
# مدیریت داستان‌ها (ادمین)
# ==========================================
@app.route('/api/stories', methods=['GET'])
def list_stories():
    guard = require_admin()
    if guard:
        return guard
    stories = []
    for fname in sorted(os.listdir(STORIES_DIR)):
        if fname.endswith('.json') and not fname.startswith('comments_'):
            fpath = os.path.join(STORIES_DIR, fname)
            data = load_json(fpath, None)
            if not data:
                continue
            meta = data.get('meta', {})
            stories.append({
                'id': meta.get('id', fname[:-5]),
                'title': meta.get('title', 'بدون عنوان'),
                'subtitle': meta.get('subtitle', ''),
                'description': meta.get('description', ''),
                'author': meta.get('author', 'شهرزاد'),
                'genreId': meta.get('genreId', 'fantasy'),
                'rating': meta.get('rating', 4.8),
                'coverUrl': f"/files/covers/{meta['coverFile']}" if meta.get('coverFile') else (meta.get('coverUrl') or ''),
                'published': meta.get('published', True),
                'isFeatured': meta.get('isFeatured', False),
                'updatedAt': meta.get('updatedAt', ''),
                'nodeCount': len(data.get('nodes', [])),
                'chapterCount': len(meta.get('chapters', [])),
                'chapters': meta.get('chapters', []),
            })
    return jsonify(stories)


@app.route('/api/stories/<story_id>', methods=['GET'])
def get_story(story_id):
    guard = require_admin()
    if guard:
        return guard
    safe_id = secure_filename(story_id)
    fpath = os.path.join(STORIES_DIR, f"{safe_id}.json")
    if not os.path.exists(fpath):
        return jsonify({'error': 'داستان یافت نشد'}), 404
    return jsonify(load_json(fpath, {}))


@app.route('/api/stories/<story_id>', methods=['POST'])
def save_story(story_id):
    guard = require_admin()
    if guard:
        return guard
    safe_id = secure_filename(story_id)
    data = request.json
    if not data:
        return jsonify({'error': 'دیتای خالی'}), 400
    meta = data.setdefault('meta', {})
    meta['id'] = safe_id
    meta['updatedAt'] = datetime.utcnow().isoformat()
    meta['version'] = int(meta.get('version', 0)) + 1
    if not isinstance(meta.get('chapters', []), list):
        meta['chapters'] = []
    fpath = os.path.join(STORIES_DIR, f"{safe_id}.json")
    save_json(fpath, data)
    return jsonify({'status': 'saved', 'id': safe_id, 'version': meta['version']})


@app.route('/api/stories/<story_id>', methods=['DELETE'])
def delete_story(story_id):
    guard = require_admin()
    if guard:
        return guard
    safe_id = secure_filename(story_id)
    fpath = os.path.join(STORIES_DIR, f"{safe_id}.json")
    if os.path.exists(fpath):
        os.remove(fpath)
    cpath = comments_path(safe_id)
    if os.path.exists(cpath):
        os.remove(cpath)
    return jsonify({'status': 'deleted'})


@app.route('/api/stories/<story_id>/duplicate', methods=['POST'])
def duplicate_story(story_id):
    guard = require_admin()
    if guard:
        return guard
    safe_id = secure_filename(story_id)
    fpath = os.path.join(STORIES_DIR, f"{safe_id}.json")
    if not os.path.exists(fpath):
        return jsonify({'error': 'داستان یافت نشد'}), 404
    data = load_json(fpath, None)
    if not data:
        return jsonify({'error': 'داستان خراب است'}), 400
    new_id = f"{safe_id}_copy_{uuid.uuid4().hex[:4]}"
    data['meta']['id'] = new_id
    data['meta']['title'] = f"{data['meta'].get('title', 'داستان')} (کپی)"
    data['meta']['published'] = False
    save_json(os.path.join(STORIES_DIR, f"{new_id}.json"), data)
    return jsonify({'status': 'duplicated', 'id': new_id})


# ==========================================
# API عمومی اپلیکیشن موبایل
# ==========================================
@app.route('/api/public/stories', methods=['GET'])
def public_stories():
    base_url = request.host_url.rstrip('/')
    result = []
    for fname in sorted(os.listdir(STORIES_DIR)):
        if not fname.endswith('.json') or fname.startswith('comments_'):
            continue
        fpath = os.path.join(STORIES_DIR, fname)
        data = load_json(fpath, None)
        if not data:
            continue
        meta = data.get('meta', {})
        if meta.get('published') is False:
            continue

        chapters = meta.get('chapters', [])
        cover_url = meta.get('coverUrl') or (
            f"{base_url}/files/covers/{meta['coverFile']}" if meta.get('coverFile') else ''
        )

        result.append({
            'id': meta.get('id', fname[:-5]),
            'title': meta.get('title', 'داستان بدون عنوان'),
            'subtitle': meta.get('subtitle', 'ماجرای تعاملی شهرزاد'),
            'description': meta.get('description', ''),
            'author': meta.get('author', 'شهرزاد'),
            'status': meta.get('status', 'در حال انتشار'),
            'genreId': meta.get('genreId', 'fantasy'),
            'rating': float(meta.get('rating', 4.8)),
            'ratingCount': int(meta.get('ratingCount', 0)),
            'isFeatured': bool(meta.get('isFeatured', False)),
            'cover': cover_url,
            'chapters': len(chapters),
            'chapterList': [
                {
                    'id': c.get('id', ''),
                    'title': c.get('title', 'فصل'),
                    'description': c.get('description', ''),
                    'unlockCost': int(c.get('unlockCost', 0) or 0),
                    'startNodeId': c.get('startNodeId', 'node_start'),
                }
                for c in chapters
            ],
            'nodeCount': len(data.get('nodes', [])),
            'version': int(meta.get('version', 1)),
            'updatedAt': meta.get('updatedAt', ''),
        })
    return jsonify(result)


@app.route('/api/public/stories/<story_id>/package', methods=['GET'])
def public_story_package(story_id):
    safe_id = secure_filename(story_id)
    fpath = os.path.join(STORIES_DIR, f"{safe_id}.json")
    if not os.path.exists(fpath):
        return jsonify({'error': 'داستان یافت نشد'}), 404

    data = load_json(fpath, None)
    if not data:
        return jsonify({'error': 'داستان خراب است'}), 500

    base_url = request.host_url.rstrip('/')
    nodes = data.get('nodes', [])
    audio = data.get('audio') or {}
    meta = data.get('meta', {})

    assets_to_download = []
    seen = set()

    def add_asset(key, url):
        if key and key not in seen:
            seen.add(key)
            assets_to_download.append({'key': key, 'url': url})

    for n in nodes:
        if n.get('sceneBgPath'):
            p = n['sceneBgPath']
            add_asset(f"scene_bgs/{p}", f"{base_url}/files/assets/scene_bgs/{p}")
        if n.get('positionMode') != 'center':
            if n.get('characterPath'):
                p = n['characterPath']
                add_asset(f"characters/{p}", f"{base_url}/files/assets/characters/{p}")
            if n.get('charBgPath'):
                p = n['charBgPath']
                add_asset(f"char_bgs/{p}", f"{base_url}/files/assets/char_bgs/{p}")

    audio_payload = None
    if audio.get('filename'):
        af = audio['filename']
        audio_payload = {
            'key': f"audio/{af}",
            'filename': af,
            'url': f"{base_url}/files/audio/{af}",
            'startSec': float(audio.get('startSec', 0)),
            'endSec': float(audio.get('endSec', 0))
        }
        add_asset(audio_payload['key'], audio_payload['url'])

    cover = meta.get('coverUrl') or (
        f"{base_url}/files/covers/{meta['coverFile']}" if meta.get('coverFile') else ''
    )

    return jsonify({
        'meta': {
            'id': meta.get('id', safe_id),
            'title': meta.get('title', ''),
            'subtitle': meta.get('subtitle', ''),
            'description': meta.get('description', ''),
            'author': meta.get('author', 'شهرزاد'),
            'genreId': meta.get('genreId', 'fantasy'),
            'rating': meta.get('rating', 4.8),
            'status': meta.get('status', 'در حال انتشار'),
            'cover': cover,
            'chapters': [
                {
                    'id': c.get('id', ''),
                    'title': c.get('title', 'فصل'),
                    'description': c.get('description', ''),
                    'unlockCost': int(c.get('unlockCost', 0) or 0),
                    'startNodeId': c.get('startNodeId', 'node_start'),
                }
                for c in meta.get('chapters', [])
            ],
            'version': int(meta.get('version', 1)),
        },
        'settings': data.get('settings', {'charLimits': {'right': 190, 'left': 190, 'center': 280}}),
        'audio': audio_payload,
        'assets': assets_to_download,
        'startNodeId': 'node_start',
        'endNodeId': 'node_end',
        'nodes': nodes
    })


# ==========================================
# دیتای اولیه: ۳ داستان نمونه (فقط بار اول ساخته می‌شوند)
# ==========================================
def make_line_nodes(prefix, lines, x_base=2450):
    """از دیالوگ‌های نمونه، گره‌های گراف می‌سازد (prefix یکتا برای هر دسته)"""
    nodes = []
    for i, ln in enumerate(lines):
        nid = f"{prefix}{i}"
        nodes.append({
            'id': nid,
            'type': 'normal',
            'x': x_base - i * 350,
            'y': 2300,
            'positionMode': 'right' if ln['who'] == 'female' else 'left',
            'speakerName': ln['name'],
            'characterPath': '',
            'charBgPath': '',
            'sceneBgPath': '',
            'text': ln['text'],
            'nextNodeId': '',
            'choices': []
        })
        if i > 0:
            nodes[-2]['nextNodeId'] = nid
    nodes[-1]['nextNodeId'] = 'node_end'
    return nodes


def seed_default_stories():
    first = not os.path.exists(STORIES_DIR) or len([f for f in os.listdir(STORIES_DIR) if f.endswith('.json') and not f.startswith('comments_')]) == 0
    if not first:
        return

    seeds = [
        {
            'id': 'story_cold_hearts',
            'title': 'قلب‌های سرد',
            'subtitle': 'عاشقانه • دکترها و راز قدیمی',
            'genreId': 'romance',
            'description': 'مینا، پزشک جوان و سردخوی شهر، مجبور می‌شود با آرش، همکار سابق و عشق ازدست‌رفته‌اش، شیفت شب بخش اورژانس را مشترک کار کند. خاطره‌های قدیمی و راز یک شب بارانی، دیگر اجازه نمی‌دهد به رابطه‌شان «سرد» بگویند.',
            'isFeatured': True,
            'chapters': [
                {'id': 'ch1', 'title': 'فصل اول: اولین شیفت مشترک', 'description': 'بعد از سه سال سکوت، مینا و آرش پشت در اورژانس به هم می‌رسند.', 'unlockCost': 0, 'startNodeId': 'story1_a0'},
                {'id': 'ch2', 'title': 'فصل دوم: صدای ضبط‌شده', 'description': 'یک نوار قدیمی در اتاق پزشکان، کل حقیقت را لو می‌دهد.', 'unlockCost': 10, 'startNodeId': 'story1_b0'},
                {'id': 'ch3', 'title': 'فصل سوم: شب بارانی', 'description': 'مینا بالاخره حرف آن شب را می‌شنود.', 'unlockCost': 15, 'startNodeId': 'story1_c0'},
            ],
            'lines1': [
                {'who': 'female', 'name': 'مینا', 'text': 'آرش؟ تو... چرا شیفت من رو گرفتی؟'},
                {'who': 'male', 'name': 'آرش', 'text': 'مسئول شیفت گفت فقط من می‌تونم بلند شب رو بپوشونم. تصادفی بود، قسم می‌خورم.'},
                {'who': 'female', 'name': 'مینا', 'text': 'تصادفی؟ سه ساله بهت حرفی نمی‌زنم و حالا باید تا صبح پیشم باشی؟'},
                {'who': 'male', 'name': 'آرش', 'text': 'خب... شاید این شبه مجالی باشه برای اون حرفی که اون شب بارونی نگفتم.'},
                {'who': 'female', 'name': 'مینا', 'text': 'اول بیمارها. بعد... شاید حرفت رو شنیدم.'},
            ],
            'lines2': [
                {'who': 'female', 'name': 'مینا', 'text': 'این نوار... صدای خودمه! مال آخرین شب دانشگاه.'},
                {'who': 'male', 'name': 'آرش', 'text': 'پس همه این سالا فکر می‌کردی من پیغامت رو نشنیدم؟'},
                {'who': 'female', 'name': 'مینا', 'text': 'یعنی... تو شنیدیش؟ و همچنان ساکت موندی؟'},
                {'who': 'male', 'name': 'آرش', 'text': 'ساکتم! چون از رئیس بخش شنیدم که نوار رو مخفی کردن، نه از تو!'},
                {'who': 'female', 'name': 'مینا', 'text': 'پس بیا اینجا تمومش کنیم. همه چیز رو، از اول.'},
            ],
            'lines3': [
                {'who': 'male', 'name': 'آرش', 'text': 'اون شب بارونی گفتم که از اول روز اول پشتت رو دیدم... و نتونستم بگم.'},
                {'who': 'female', 'name': 'مینا', 'text': 'سه سال انتظار برای یه جمله؟ تو واقعاً سردترین آدم شهر هستی، آرش.'},
                {'who': 'male', 'name': 'آرش', 'text': 'پس از امشب دیگه سرد نیستم. اورژانس رو ببند، بریم خونه.'},
                {'who': 'female', 'name': 'مینا', 'text': 'حالا دیگه حرف زدن آسون شده، نه؟'},
                {'who': 'female', 'name': 'مینا', 'text': 'قول بده دیگه هیچ پیغامی رو نجات ندی روی نوار...'},
            ],
        },
        {
            'id': 'story_city_shadows',
            'title': 'سایه‌های شهر',
            'subtitle': 'جنایی • کارآگر و ساعت سبز',
            'genreId': 'crime',
            'description': 'کارآگر یاسین در شهری مه‌گرفته دنبال قاتلی است که هر بار یک ساعت فسفری سبز در صحنه جرم جا می‌گذارد. تنها سرنخ، همسایه‌ای است که هیچ‌وقت چهره‌اش را ندیده.',
            'isFeatured': False,
            'chapters': [
                {'id': 'ch1', 'title': 'فصل اول: ساعتِ سبز', 'description': 'جسد سومین قربانی در بندر پیدا می‌شود و یاسین اولین تماس تلفنی قاتل را می‌گیرد.', 'unlockCost': 0, 'startNodeId': 'story2_a0'},
                {'id': 'ch2', 'title': 'فصل دوم: همسایه‌ی خاموش', 'description': 'یاسین به در خانه همسایه‌ای می‌رود که هیچ‌وقت چهره‌اش را ندیده.', 'unlockCost': 8, 'startNodeId': 'story2_b0'},
            ],
            'lines1': [
                {'who': 'male', 'name': 'یاسین', 'text': 'باز یه ساعت سبز! دقیقاً کنار بدن، مثل دوتا قبلی.'},
                {'who': 'female', 'name': 'لیلا', 'text': 'یاسین، خط نگاه نکن. اول دستمال بذار، بعد عکس بگیر.'},
                {'who': 'male', 'name': 'یاسین', 'text': 'لیلا، سه نفر مُردن. این دفعه به من اجازه بده اسمش رو صدا کنم!'},
                {'who': 'female', 'name': 'لیلا', 'text': 'زنگ خورد؟ کی؟'},
                {'who': 'male', 'name': 'یاسین', 'text': 'همون همسایه‌ی اسرارآمیز. گفت: «دو تا مونده، کارآگر.»'},
            ],
            'lines2': [
                {'who': 'male', 'name': 'یاسین', 'text': 'در بازه... ولی هیچ‌کس جواب نمی‌ده. فقط یه ساعت سبز روی میز پشت پنجره.'},
                {'who': 'female', 'name': 'لیلا', 'text': 'یاسین صبر کن! این یعنی داره حواسش به توئه... نه ما.'},
                {'who': 'male', 'name': 'یاسین', 'text': 'پس بذار حواسش جمع باشه. امشب من طعمه‌ام.'},
                {'who': 'female', 'name': 'لیلا', 'text': 'بدون هماهنگی؟ دیوونه‌ای!'},
                {'who': 'male', 'name': 'یاسین', 'text': 'شاید. ولی چهارمین ساعت دیگه نمی‌اد سر بندر.'},
            ],
        },
        {
            'id': 'story_dragon_queen',
            'title': 'ملکه اژدها',
            'subtitle': 'فانتزی • تخم اژدهای ملکه',
            'genreId': 'fantasy',
            'description': 'آرزو، دختر زغال‌فروش، در سال امتحان اژدهایان به‌طور تصادفی تخمِ اژدهای ملکه را از چنگ شکارچیان نجات می‌دهد و از آن لحظه، زندگی‌اش گره می‌خورد به سرنوشت یک پادشاهی.',
            'isFeatured': False,
            'chapters': [
                {'id': 'ch1', 'title': 'فصل اول: تخمِ در حال شکفتن', 'description': 'در جنگل سوخته، آرزو و شاگرد شکارچی، کاوه، هر دو به یک تخم می‌رسند.', 'unlockCost': 0, 'startNodeId': 'story3_a0'},
                {'id': 'ch2', 'title': 'فصل دوم: مامای اژدها', 'description': 'آرزو و کاوه باید تخم را پیش ملکه بازگردانند — یا پیش امپراتور بفروشند.', 'unlockCost': 12, 'startNodeId': 'story3_b0'},
            ],
            'lines1': [
                {'who': 'female', 'name': 'آرزو', 'text': 'کاوه! دست نگه‌دار... این تخم داره می‌شکافته!'},
                {'who': 'male', 'name': 'کاوه', 'text': 'آفرین! من هفت ماه دنبالشم تا جایزه شکارچی‌ها رو بگیرم.'},
                {'who': 'female', 'name': 'آرزو', 'text': 'جایزه؟ اون توش یه بچه‌ست، نه طلا.'},
                {'who': 'male', 'name': 'کاوه', 'text': 'چشمش... داشت به من نگاه می‌کرد. تو می‌دونستین اونا همین‌قدر... انسانین؟'},
                {'who': 'female', 'name': 'آرزو', 'text': 'حالا که می‌دونی، کنارم وایسا. مامای اژدها شدی، شکارچی!'},
            ],
            'lines2': [
                {'who': 'female', 'name': 'آرزو', 'text': 'ملکه توی دژ آواز می‌خونه... فکر کنم بچه‌ش رو صدا می‌زنه.'},
                {'who': 'male', 'name': 'کاوه', 'text': 'اگر ببریمش پیش امپراتور، تا آخر عمر پولداریم. اگر ببریمش پیش ملکه... شاید اعدامیم.'},
                {'who': 'female', 'name': 'آرزو', 'text': 'کاوه، اون فقط مادرشه. ما بچه رو نمی‌فروشیم.'},
                {'who': 'male', 'name': 'کاوه', 'text': 'باشه... ولی قول بده اگه ملکه آتیش گرفت، جلو من بایستی!'},
                {'who': 'female', 'name': 'آرزو', 'text': 'قول. حالا راه بیفت، سفر سه روزه داریم.'},
            ],
        },
    ]

    for s in seeds:
        prefixes = ['a', 'b', 'c']
        line_keys = ['lines1', 'lines2', 'lines3']
        nodes = []
        prev_last_id = None
        for idx, prefix in enumerate(prefixes):
            key = line_keys[idx]
            if key not in s:
                break
            batch = make_line_nodes(f"{s['id']}_{prefix}", s[key], x_base=2450 - idx * 900)
            if prev_last_id:
                prev = next(n for n in nodes if n['id'] == prev_last_id)
                prev['nextNodeId'] = batch[0]['id']
            nodes.extend(batch)
            prev_last_id = batch[-1]['id']

        # صحنه شروع هر فصل = اولین گره همان فصل
        for ci, ch in enumerate(s['chapters']):
            ch['startNodeId'] = f"{s['id']}_{prefixes[ci]}0"

        payload = {
            'meta': {
                'id': s['id'],
                'title': s['title'],
                'subtitle': s['subtitle'],
                'description': s['description'],
                'author': 'شهرزاد',
                'genreId': s['genreId'],
                'rating': 4.7,
                'isFeatured': s['isFeatured'],
                'published': True,
                'coverUrl': '',
                'chapters': s['chapters'],
                'createdAt': datetime.utcnow().isoformat(),
            },
            'settings': {'charLimits': {'right': 190, 'left': 190, 'center': 280}},
            'audio': {'filename': '', 'startSec': 0, 'endSec': 15},
            'nodes': nodes,
        }
        save_json(os.path.join(STORIES_DIR, f"{s['id']}.json"), payload)

    # کاربر تست
    users = load_json(USERS_FILE, {})
    if not users:
        salt, ph = hash_password('1234')
        users['demo'] = {
            'username': 'demo', 'salt': salt, 'passwordHash': ph,
            'displayName': 'بازیکن نمونه', 'avatarUri': None, 'diamonds': 100,
            'joinedAt': 0, 'savedStoryIds': [], 'readingStoryIds': [], 'finishedStoryIds': [],
            'finishedChapters': {}, 'unlockedChapters': {}, 'ratings': {},
            'settings': {'notifications': True, 'darkMode': False, 'music': True},
        }
        save_users(users)


seed_default_stories()


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)