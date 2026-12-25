# 统一入口；GNU Make 3.81。
# 纯声明能力包（platform: "any", runtime: "declarative"）：仅 JSON/manifest 静态校验 + 确定性 ZIP 打包，无 Rust/native 构建。
.DEFAULT_GOAL := help
NODE ?= node
VERSION ?=
export CAP_VERSION = $(VERSION)

.PHONY: help doctor install clean format lint test build dev deploy capability-google-calendar
help doctor install clean format lint test build dev deploy:
	$(NODE) scripts/project.mjs $@

# 兼容按目标名调用，不列在 help 中。
capability-google-calendar: build
