package bootstrap

import (
	"strconv"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"dyah/routes"
)

// Options describes the portfolio application to Laravel Go.
//
// The site only needs routing and a few JSON endpoints, so no database,
// session, or Inertia packages are registered here.
func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:    routes.Web,
			API:    routes.API,
			Health: "/up",
		},
		Configure: func(cfg *config.Config, env *config.Env) {
			// Vercel (dan platform serverless lain) menentukan port lewat PORT.
			// Laravel Go memakai SERVER_PORT, jadi selaraskan bila PORT tersedia.
			port := env.String("PORT", "")
			if port == "" {
				return
			}
			number, err := strconv.Atoi(port)
			if err != nil || number <= 0 || number > 65535 {
				return
			}
			cfg.Server.Port = number
			if env.String("SERVER_HOST", "") == "" {
				cfg.Server.Host = "0.0.0.0"
			}
		},
	}
}
