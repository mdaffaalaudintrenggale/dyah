package routes

import (
	"net/http"
	"os"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"dyah/handlers/portfolio"
)

// Web registers the public pages and static assets.
func Web(route *routing.Router, cfg *config.Config) {
	// Di Vercel, file statis (public/) disajikan oleh CDN Vercel. Router Go
	// hanya menangani API, sehingga tidak bergantung pada folder public di
	// dalam function bundle.
	if os.Getenv("VERCEL") == "" {
		home := portfolio.Home(cfg)
		admin := portfolio.Admin(cfg)

		route.Get("/", home)
		route.Get("/index.html", home)
		route.Get("/admin", admin)

		// Everything else (CSS, JS, images, fonts) comes from public/.
		route.Static(cfg.App.PublicPath())
	}

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
