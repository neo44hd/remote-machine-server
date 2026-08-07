# Contributing to Remote Machine Server

Thank you for your interest in contributing! This document outlines guidelines for development.

## Development Setup

### Prerequisites
- Node.js 18+
- npm or yarn
- Git
- macOS (Linux/Windows support coming)

### Installation
```bash
# Clone the repository
git clone https://github.com/neo44hd/remote-machine-server.git
cd remote-machine-server

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Start development server
npm run dev
```

## Project Structure

```
remote-machine-server/
├── src/
│   ├── index.js              # Entry point
│   ├── server.js             # Express setup
│   ├── modules/              # Core business logic
│   ├── routes/               # API endpoints
│   ├── middleware/           # Express middleware
│   ├── utils/                # Helper utilities
│   └── public/               # Web UI assets
├── tests/                    # Test suites
├── docs/                     # Documentation
├── docker/                   # Docker configuration
└── package.json              # Dependencies
```

## Development Workflow

### 1. Create a Feature Branch
```bash
git checkout -b feature/your-feature-name
```

**Branch naming conventions:**
- `feature/` — New features
- `fix/` — Bug fixes
- `docs/` — Documentation updates
- `refactor/` — Code refactoring
- `test/` — Test improvements
- `perf/` — Performance improvements

### 2. Make Changes
```bash
# Start dev server with hot reload
npm run dev

# In another terminal, run tests
npm test:watch
```

### 3. Follow Code Style
```bash
# Format code
npm run format

# Lint code
npm run lint

# Fix linting issues
npm run lint:fix
```

**Code style guidelines:**
- Use consistent indentation (2 spaces)
- Use meaningful variable names
- Add comments for complex logic
- Keep functions small and focused
- Follow existing patterns

### 4. Write Tests
```bash
# Unit tests
npm test

# Integration tests
npm test:integration

# Coverage report
npm run test:coverage
```

**Test requirements:**
- New features must have tests
- Bug fixes should have regression tests
- Aim for >80% coverage
- Tests should be isolated and fast

### 5. Commit Changes
```bash
# Stage changes
git add .

# Commit with descriptive message
git commit -m "feat: add file upload progress tracking

- Implement progress events via WebSocket
- Add percentage indicator to UI
- Support chunked uploads for large files

Closes #123"
```

**Commit message format:**
```
type(scope): subject

body

footer
```

**Types:**
- `feat:` — New feature
- `fix:` — Bug fix
- `docs:` — Documentation
- `style:` — Code style (formatting, semicolons)
- `refactor:` — Code refactoring
- `test:` — Adding or updating tests
- `perf:` — Performance improvements

### 6. Push and Create Pull Request
```bash
git push origin feature/your-feature-name
```

Then create a Pull Request on GitHub:
- Title: Clear, concise description
- Description: Explain what and why
- Link related issues
- Include screenshots/videos if UI changes

## Code Quality Standards

### Linting
```bash
npm run lint
```

Project uses ESLint with AirBnB config.

### Testing
```bash
npm test
```

Minimum coverage requirements:
- Statements: 80%
- Branches: 75%
- Functions: 80%
- Lines: 80%

### Documentation
- Update README if adding features
- Add JSDoc comments to functions
- Update API docs for new endpoints
- Add examples for complex features

## API Development

### Adding a New Endpoint

1. **Create route handler** (`src/routes/myfeature.js`):
```javascript
const express = require('express');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/machine/myfeature
 * Description of what this endpoint does
 * @query {string} param1 - Query parameter
 * @returns {object} Response data
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    // Implementation
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
```

2. **Register route** (in `src/server.js`):
```javascript
const myFeatureRoutes = require('./routes/myfeature');
app.use('/api/machine/myfeature', myFeatureRoutes);
```

3. **Write tests** (`tests/integration/api/myfeature.test.js`):
```javascript
describe('MyFeature API', () => {
  it('should return feature data', async () => {
    const response = await request(app)
      .get('/api/machine/myfeature')
      .set('Authorization', `Bearer ${token}`);
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });
});
```

4. **Update API docs** (`docs/API.md`):
- Add endpoint specification
- Include request/response examples
- Document error cases

## Module Development

### Creating a Module (`src/modules/mymodule.js`)

```javascript
/**
 * MyModule - Handles XYZ functionality
 */
class MyModule {
  constructor(config) {
    this.config = config;
  }

  /**
   * Do something important
   * @param {string} param - Parameter
   * @returns {Promise<object>} Result
   * @throws {ValidationError} If param invalid
   */
  async doSomething(param) {
    // Validate input
    if (!param) {
      throw new ValidationError('param required');
    }

    // Implementation
    return { success: true };
  }
}

module.exports = MyModule;
```

### Testing Module

```javascript
const MyModule = require('../src/modules/mymodule');

describe('MyModule', () => {
  let module;

  beforeEach(() => {
    module = new MyModule({ /* config */ });
  });

  it('should do something', async () => {
    const result = await module.doSomething('test');
    expect(result.success).toBe(true);
  });

  it('should throw on invalid input', async () => {
    await expect(
      module.doSomething(null)
    ).rejects.toThrow('param required');
  });
});
```

## Documentation

### Updating README
- Keep overview concise
- Update feature list
- Add new section if major feature
- Update table of contents

### API Documentation
- Document all endpoints
- Include request/response examples
- Document all parameters
- Document error cases

### Architecture Documentation
- Update diagrams if structure changes
- Explain major design decisions
- Include data flow examples

## Performance Considerations

### Before Optimization
1. Measure: Use profiler to identify bottlenecks
2. Verify: Confirm optimization is needed
3. Implement: Make minimal change
4. Test: Ensure tests still pass
5. Measure: Verify improvement

### Benchmarking
```bash
# Node.js profiler
node --prof src/index.js

# Analyze profile
node --prof-process isolate-*.log > profile.txt
```

## Security

### Before Submitting
- [ ] No hardcoded credentials
- [ ] No console.log sensitive data
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention (if applicable)
- [ ] XSS prevention (sanitize output)
- [ ] Rate limiting considered
- [ ] Audit logging considered

### Security Review Checklist
- Is input validated?
- Are permissions checked?
- Is output sanitized?
- Are secrets protected?
- Is the change logged?

## Release Process

### Version Numbering
Uses semantic versioning: `MAJOR.MINOR.PATCH`

- `MAJOR` — Breaking changes
- `MINOR` — New features (backward compatible)
- `PATCH` — Bug fixes

### Release Checklist
- [ ] All tests passing
- [ ] Code reviewed and approved
- [ ] Documentation updated
- [ ] CHANGELOG updated
- [ ] Version bumped in package.json
- [ ] Tag created: `git tag v1.0.0`
- [ ] Release notes prepared
- [ ] Docker image built and pushed

## Reporting Bugs

### Before Reporting
- Check existing issues first
- Try to reproduce on latest code
- Gather error logs and context

### Bug Report Format
```markdown
## Description
Brief description of the bug

## Steps to Reproduce
1. ...
2. ...
3. ...

## Expected Behavior
What should happen

## Actual Behavior
What actually happens

## Environment
- OS: macOS 12.0
- Node: 18.0.0
- Version: 1.0.0

## Logs/Screenshots
Attach error logs or screenshots
```

## Getting Help

- **Issues:** Use GitHub Issues
- **Discussions:** Use GitHub Discussions
- **Documentation:** Check `/docs` folder
- **Examples:** See test files for usage examples

## Code of Conduct

- Be respectful and inclusive
- Welcome different perspectives
- No harassment or discrimination
- Focus on code and ideas, not people

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

**Thanks for contributing to Remote Machine Server!** 🚀
