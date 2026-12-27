const { jestConfig } = require('@salesforce/sfdx-lwc-jest/config');
module.exports = {
    ...jestConfig,
    // Jest cannot find a CSS-only module by itself.
    moduleNameMapper: {
        '^c/kilimTokens$': '<rootDir>/ui/main/default/lwc/kilimTokens/kilimTokens.css',
        '^c/kilimThemes$': '<rootDir>/ui/main/default/lwc/kilimThemes/kilimThemes.css',
        '^c/kilimLayout$': '<rootDir>/ui/main/default/lwc/kilimLayout/kilimLayout.css',
        '^c/kilimCard$': '<rootDir>/ui/main/default/lwc/kilimCard/kilimCard.css'
    }
};
