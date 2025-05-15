import flet as ft
from flet import TemplateRoute
def main(page: ft.Page):
    page.window.width = 380
    page.window.height = 700
    page.title = "QuQomp"
    page.bgcolor = ft.Colors.TRANSPARENT
    page.padding = 0
    page.decoration = ft.BoxDecoration(
        image=ft.DecorationImage(
            src="images/bk.jpg",
            fit=ft.ImageFit.COVER
        )
    )
    data = page.route
    def route_change(e: ft.RouteChangeEvent):
        global data
        data = e.route
    page.on_route_change = route_change

    name = data.split("/")[1]
    row = ft.Row(controls=[ft.Container(width=15),
                           ft.CircleAvatar(width=50,height=50),
                           ft.Container(width=10),
                           ft.Text(value=name)
                           ])
    row.spacing = 0
    page.add(
        ft.Column(
            controls=[
                ft.Container(height=15),
                row
            ],spacing=0
        )
    )


app = ft.app(main, view=ft.WEB_BROWSER, assets_dir="assets",export_asgi_app=True)
