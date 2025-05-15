import flet as ft

def main(page: ft.Page):
    def route_change(e: ft.RouteChangeEvent):
        page.views.clear()
        page.views.append(
            ft.View(
                route=page.route,
                controls=[ft.Text(f"Current route: {page.route}")]
            )
        )
        page.update()

    page.on_route_change = route_change
ft.app(target=main, view=ft.AppView.WEB_BROWSER ,port=8020)
