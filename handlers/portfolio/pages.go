package portfolio

import (
	"go.laravel.com/config"
	"go.laravel.com/web"
)

// Home serves the portfolio landing page.
func Home(cfg *config.Config) web.Handler {
	return func(*web.Request) *web.Response {
		return web.File(cfg.App.PublicPath("index.html"))
	}
}

// Admin serves the content management panel.
func Admin(cfg *config.Config) web.Handler {
	return func(*web.Request) *web.Response {
		return web.File(cfg.App.PublicPath("admin.html"))
	}
}
