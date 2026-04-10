const fs = require('fs');

try {
    const lockFile = fs.readFileSync('package-lock.json', 'utf8');
    const lock = JSON.parse(lockFile);

    function checkPackage(path, info) {
        if (info.dependencies && info.dependencies.glob) {
            console.log(`${path} requires glob: ${info.dependencies.glob.version || info.dependencies.glob}`);
        }
        if (info.requires && info.requires.glob) {
            console.log(`${path} requires glob: ${info.requires.glob}`);
        }
    }

    function traverse(dependencies, path = []) {
        if (!dependencies) return;
        for (const [name, info] of Object.entries(dependencies)) {
            checkPackage(path.concat(name).join(' > '), info);
            if (info.dependencies) traverse(info.dependencies, [...path, name]);
        }
    }

    // V2/V3 packages
    if (lock.packages) {
        for (const [name, info] of Object.entries(lock.packages)) {
            if (info.dependencies && info.dependencies.glob) {
                console.log(`${name} dependencies.glob = ${info.dependencies.glob}`);
            }
            if (info.devDependencies && info.devDependencies.glob) {
                console.log(`${name} devDependencies.glob = ${info.devDependencies.glob}`);
            }
        }
    } else if (lock.dependencies) {
        traverse(lock.dependencies);
    }

} catch (e) {
    console.error(e);
}
