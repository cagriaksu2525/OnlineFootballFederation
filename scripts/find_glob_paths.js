const fs = require('fs');

try {
    const lockFile = fs.readFileSync('package-lock.json', 'utf8');
    const lock = JSON.parse(lockFile);

    function findGlob(dependencies, path = []) {
        if (!dependencies) return;

        for (const [name, info] of Object.entries(dependencies)) {
            if (name === 'glob') {
                console.log(`Found glob@${info.version} in ${path.join(' > ')}`);
            }
            if (info.dependencies) {
                findGlob(info.dependencies, [...path, name]);
            }
        }
    }

    // Check root dependencies (v1 lockfile style or v3/v2 backwards compat)
    if (lock.dependencies) {
        findGlob(lock.dependencies);
    }

    // Also check packages (v2/v3 style)
    if (lock.packages) {
        for (const [pkgPath, info] of Object.entries(lock.packages)) {
            if (pkgPath.endsWith('node_modules/glob')) {
                console.log(`Found ${pkgPath} version: ${info.version}`);
            }
        }
    }

} catch (e) {
    console.error("Error parsing package-lock.json", e);
}
