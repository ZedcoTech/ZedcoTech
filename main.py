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
            ft.NavigationBarDestination(icon=ft.Icons.HOME, label="خانه"),
            ft.NavigationBarDestination(icon=ft.Icons.QUESTION_ANSWER_OUTLINED, label="سوالات"),
            ft.NavigationBarDestination(icon=ft.Icons.SETTINGS,label="تنظیمات"),
        ]
    )


    data = page.route
    def route_change(e: ft.RouteChangeEvent):
        global data
        data = e.route
    page.on_route_change = route_change

    name = data.split("/")[1]
    row = ft.Row(controls=[ft.Container(width=15),
                           ft.CircleAvatar(width=50,height=50,background_image_src="prof.png"),
                           ft.Container(width=10),
                           ft.Text(value=name)
                           ])
    row.spacing = 0

    Study_title = ft.Container(content=ft.Text(
        value="زمان مطالعه",size=w*0.025,weight=ft.FontWeight.BOLD
        ))
    Study_title.alignment = ft.alignment.center

    Study_time = ft.Container(content=ft.Text(
        value="00:00:00",size=w*0.025,weight=ft.FontWeight.BOLD
        ))
    Study_time.alignment = ft.alignment.center

    Button_time = ft.Container(content=ft.FilledButton(
        text="شروع مطالعه",
        bgcolor=ft.Colors.BLUE_900,
        color=ft.Colors.WHITE,
        width=w/10,height=h/18,
        style=ft.ButtonStyle(shape=ft.RoundedRectangleBorder(10))
        ))
    Button_time.alignment = ft.alignment.center

    main_page = ft.Column(
            controls=[
                ft.Container(height=15),
                row,
                ft.Container(height=20),
                Study_title,
                ft.Container(height=20),
                Study_time,
                ft.Container(height=50),
                Button_time

            ],spacing=0
        )
    page.add(
        main_page
    )


app = ft.app(main, view=ft.FLET_APP_WEB, assets_dir="assets",port=8020)
