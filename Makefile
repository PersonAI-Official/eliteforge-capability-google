# 统一入口；GNU Make 3.81 兼容（macOS / Linux / Windows GNU Make）。
# 管理 eliteforge-capability-google 下的 Google Workspace 账号包与产品能力包集合。
.DEFAULT_GOAL := help

NODE ?= node
VERSION ?=
SKIP_TESTS ?= false
PACK ?=
BUMP ?= patch
ALLOW_PLACEHOLDER_CLIENT_ID ?=

export CAP_VERSION = $(VERSION)
export CAP_SKIP_TESTS = $(SKIP_TESTS)
export CAP_PACK = $(PACK)
export CAP_BUMP = $(BUMP)
export ALLOW_PLACEHOLDER_CLIENT_ID

.PHONY: help doctor install clean format lint test build dev deploy sync-version bump-version
help doctor install clean format lint test build dev deploy sync-version bump-version:
	$(NODE) scripts/project.mjs $@
