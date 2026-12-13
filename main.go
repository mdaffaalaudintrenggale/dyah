package main

import (
	laravel "go.laravel.com"

	"dyah/bootstrap"
)

func main() {
	laravel.Run(bootstrap.Options())
}
