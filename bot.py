import flet as ft
import os
def main(page: ft.Page):
    
    name = page.query.to_dict
    print(name)
    # ایجاد و افزودن ویجت متنی برای نمایش نام کاربر
    welcome_text = ft.Text(value=f"سلام {name} 👋", size=24)
    page.add(welcome_text)

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8550))
    ft.app(target=main, view=ft.WEB_BROWSER, port=port, address="0.0.0.0")