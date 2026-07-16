.PHONY: build test lint fmt typecheck checkall pre-commit

build:
	npm run build

test:
	npm run test

lint:
	npm run lint

fmt:
	npm run fmt

typecheck:
	npm run typecheck

# Full verification gate: lint, typecheck, build, test
checkall: lint typecheck build test

# Pre-commit entry point. Runs `pre-commit run --all-files` when the
# pre-commit hook framework is installed; otherwise it is a no-op.
pre-commit:
	@if command -v pre-commit >/dev/null 2>&1; then \
		echo "Running pre-commit on all files..."; \
		pre-commit run --all-files; \
	else \
		echo "pre-commit not installed; skipping (no-op)."; \
	fi
