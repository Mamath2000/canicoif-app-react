// Access to the statistics, account by account. An account never changed since version 3.1 keeps what the former
// setting, common to all accounts, gave it.
const hasStatsAccess = (user, settings) => user.statsAccess ?? settings.showStatsFlag;

module.exports = { hasStatsAccess };
