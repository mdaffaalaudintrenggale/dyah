package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"dyah/handlers/portfolio"
)

// API registers the JSON endpoints used by the admin panel.
// Laravel Go mounts this router under /api.
func API(route *routing.Router, cfg *config.Config) {
	api := portfolio.NewAPI(cfg)

	route.Post("/login", api.Login)
	route.Put("/password", api.UpdatePassword)
	route.Get("/content", api.GetContent)
	route.Put("/content", api.PutContent)
	route.Post("/upload", api.Upload)
}
