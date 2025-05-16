import flet as ft
from flet import TemplateRoute
def main(page: ft.Page):
    page.window.width = 380
    page.window.height = 700
    page.title = "QuQomp"
    page.bgcolor = ft.Colors.TRANSPARENT
    page.padding = 0
    page.decoration = ft.BoxDecoration(
        image=ft.DecorationImage(src="bk.png",fit=ft.ImageFit.COVER)
    )
    w = page.width
    h = page.height
    page.navigation_bar = ft.NavigationBar(
        bgcolor=ft.Colors.TRANSPARENT,
        height=h/12,
        destinations=[
            ft.NavigationBarDestination(icon=ft.Icons.HOME, label="Home"),
            ft.NavigationBarDestination(icon=ft.Icons.QUESTION_ANSWER_OUTLINED, label="Questions"),
            ft.NavigationBarDestination(icon=ft.Icons.SETTINGS,label="Settings"),
        ]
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


app = ft.app(main, view=ft.FLET_APP_WEB, assets_dir="assets",port=8020)
