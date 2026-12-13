package bootstrap

import (
	laravel "go.laravel.com"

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
	}
}
