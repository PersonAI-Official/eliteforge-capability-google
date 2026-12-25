# 统一入口；GNU Make 3.81。
.DEFAULT_GOAL := help
NODE ?= node
VERSION ?=
export CAP_VERSION = $(VERSION)

.PHONY: help doctor install clean format lint test build dev deploy
help doctor install clean format lint test build dev deploy:
	$(NODE) scripts/project.mjs $@
