const MAX_PAGE_OFFSET = 100000;

function parsePagination(query = {}, { defaultLimit = 24, maxLimit = 100 } = {}) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const requestedLimit = query.limit === undefined ? defaultLimit : Number(query.limit);

  if (!Number.isSafeInteger(page) || page < 1 ||
      !Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
    return null;
  }

  const limit = Math.min(requestedLimit, maxLimit);
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip) || skip > MAX_PAGE_OFFSET) return null;

  return { page, limit, skip };
}

function setPaginationHeaders(res, pagination, total) {
  res.set({
    'X-Total-Count': String(total),
    'X-Page': String(pagination.page),
    'X-Page-Size': String(pagination.limit)
  });
}

module.exports = { parsePagination, setPaginationHeaders };
