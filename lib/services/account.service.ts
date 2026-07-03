import api from "@/lib/axios"

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  errors?: Record<string, string[]>
}

export interface AccountGroup {
  id: string
  name: string
  code?: string
  type: "assets" | "liabilities" | "income" | "expenses" | "capital"
  parentId?: string
  companyId: string
  isSystem: boolean
  createdAt: string
  updatedAt: string
  parent?: AccountGroup
  children?: AccountGroup[]
  accountHeads?: AccountHead[]
  _count?: {
    accountHeads: number
    children: number
  }
}

export interface AccountHead {
  id: string
  name: string
  code?: string
  accountGroupId: string
  companyId: string
  accountType: "debit" | "credit"
  openingBalance: number
  openingBalanceType: "debit" | "credit"
  isSystem: boolean
  isActive: boolean
  notes?: string
  createdAt: string
  updatedAt: string
  accountGroup?: AccountGroup
  ledger?: Ledger
  _count?: {
    voucherEntries: number
  }
}

export interface Ledger {
  id: string
  accountHeadId: string
  companyId: string
  openingBalance: number
  openingBalanceType: "debit" | "credit"
  isActive: boolean
  createdAt: string
  updatedAt: string
  accountHead?: AccountHead
  currentBalance?: number
  balanceType?: "debit" | "credit"
}

export interface CreateAccountGroupRequest {
  name: string
  code?: string
  type: "assets" | "liabilities" | "income" | "expenses" | "capital"
  parentId?: string
}

export interface UpdateAccountGroupRequest {
  name?: string
  code?: string
  type?: "assets" | "liabilities" | "income" | "expenses" | "capital"
  parentId?: string
}

export interface CreateAccountHeadRequest {
  name: string
  code?: string
  accountGroupId: string
  accountType: "debit" | "credit"
  openingBalance?: number
  openingBalanceType?: "debit" | "credit"
  notes?: string
}

export interface UpdateAccountHeadRequest {
  name?: string
  code?: string
  accountGroupId?: string
  accountType?: "debit" | "credit"
  openingBalance?: number
  openingBalanceType?: "debit" | "credit"
  notes?: string
  isActive?: boolean
}

class AccountService {
  protected baseUrl: string = "/api/accounts"

  protected async handleRequest<T>(request: Promise<any>): Promise<ApiResponse<T>> {
    try {
      const response = await request
      return {
        success: response.data?.success ?? true,
        data: response.data?.data ?? response.data,
        message: response.data?.message,
      }
    } catch (error: any) {
      console.error("API Error:", error)
      const data = error.response?.data
      return {
        success: false,
        message: data?.error || data?.message || error.message || "An error occurred",
        errors: data?.errors,
      }
    }
  }

  // Account Groups
  async getAccountGroups(params?: {
    type?: string
  }): Promise<ApiResponse<AccountGroup[]>> {
    const searchParams = new URLSearchParams()
    if (params?.type) searchParams.append("type", params.type)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/chart-of-accounts/groups${query ? `?${query}` : ""}`
    return this.handleRequest<AccountGroup[]>(api.get(url))
  }

  async getAccountGroup(id: string): Promise<ApiResponse<AccountGroup>> {
    return this.handleRequest<AccountGroup>(api.get(`${this.baseUrl}/chart-of-accounts/groups/${id}`))
  }

  async createAccountGroup(data: CreateAccountGroupRequest): Promise<ApiResponse<AccountGroup>> {
    return this.handleRequest<AccountGroup>(api.post(`${this.baseUrl}/chart-of-accounts/groups`, data))
  }

  async updateAccountGroup(id: string, data: UpdateAccountGroupRequest): Promise<ApiResponse<AccountGroup>> {
    return this.handleRequest<AccountGroup>(api.post(`${this.baseUrl}/chart-of-accounts/groups/${id}`, { action: "update", ...data }))
  }

  async deleteAccountGroup(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/chart-of-accounts/groups/${id}`, { action: "delete" }))
  }

  // Account Heads
  async getAccountHeads(params?: {
    accountGroupId?: string
    accountType?: string
    isActive?: boolean
    search?: string
  }): Promise<ApiResponse<AccountHead[]>> {
    const searchParams = new URLSearchParams()
    if (params?.accountGroupId) searchParams.append("accountGroupId", params.accountGroupId)
    if (params?.accountType) searchParams.append("accountType", params.accountType)
    if (params?.isActive !== undefined) searchParams.append("isActive", params.isActive.toString())
    if (params?.search) searchParams.append("search", params.search)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/chart-of-accounts/heads${query ? `?${query}` : ""}`
    return this.handleRequest<AccountHead[]>(api.get(url))
  }

  async getAccountHead(id: string): Promise<ApiResponse<AccountHead>> {
    return this.handleRequest<AccountHead>(api.get(`${this.baseUrl}/chart-of-accounts/heads/${id}`))
  }

  async createAccountHead(data: CreateAccountHeadRequest): Promise<ApiResponse<AccountHead>> {
    return this.handleRequest<AccountHead>(api.post(`${this.baseUrl}/chart-of-accounts/heads`, data))
  }

  async updateAccountHead(id: string, data: UpdateAccountHeadRequest): Promise<ApiResponse<AccountHead>> {
    return this.handleRequest<AccountHead>(api.post(`${this.baseUrl}/chart-of-accounts/heads/${id}`, { action: "update", ...data }))
  }

  async deleteAccountHead(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/chart-of-accounts/heads/${id}`, { action: "delete" }))
  }

  // Ledgers
  async getLedgers(params?: {
    isActive?: boolean
    search?: string
  }): Promise<ApiResponse<Ledger[]>> {
    const searchParams = new URLSearchParams()
    if (params?.isActive !== undefined) searchParams.append("isActive", params.isActive.toString())
    if (params?.search) searchParams.append("search", params.search)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/ledgers${query ? `?${query}` : ""}`
    return this.handleRequest<Ledger[]>(api.get(url))
  }

  async getLedger(id: string): Promise<ApiResponse<Ledger>> {
    return this.handleRequest<Ledger>(api.get(`${this.baseUrl}/ledgers/${id}`))
  }

  async createLedger(data: {
    accountHeadId: string
    openingBalance?: number
    openingBalanceType?: "debit" | "credit"
  }): Promise<ApiResponse<Ledger>> {
    return this.handleRequest<Ledger>(api.post(`${this.baseUrl}/ledgers`, data))
  }

  async updateLedger(id: string, data: {
    openingBalance?: number
    openingBalanceType?: "debit" | "credit"
    isActive?: boolean
  }): Promise<ApiResponse<Ledger>> {
    return this.handleRequest<Ledger>(api.post(`${this.baseUrl}/ledgers/${id}`, { action: "update", ...data }))
  }

  async getLedgerStatement(id: string, params?: {
    fromDate?: string
    toDate?: string
    page?: number
    limit?: number
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.fromDate) searchParams.append("fromDate", params.fromDate)
    if (params?.toDate) searchParams.append("toDate", params.toDate)
    if (params?.page) searchParams.append("page", params.page.toString())
    if (params?.limit) searchParams.append("limit", params.limit.toString())

    const query = searchParams.toString()
    const url = `${this.baseUrl}/ledgers/${id}/statement${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  // Vouchers
  async getVouchers(params?: {
    voucherType?: string
    status?: string
    fromDate?: string
    toDate?: string
    page?: number
    limit?: number
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.voucherType) searchParams.append("voucherType", params.voucherType)
    if (params?.status) searchParams.append("status", params.status)
    if (params?.fromDate) searchParams.append("fromDate", params.fromDate)
    if (params?.toDate) searchParams.append("toDate", params.toDate)
    if (params?.page) searchParams.append("page", params.page.toString())
    if (params?.limit) searchParams.append("limit", params.limit.toString())

    const query = searchParams.toString()
    const url = `${this.baseUrl}/vouchers${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  async getVoucher(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/vouchers/${id}`))
  }

  async createVoucher(data: {
    voucherType: string
    date: string
    referenceNo?: string
    narration?: string
    entries: Array<{
      accountHeadId: string
      entryType: "debit" | "credit"
      amount: number
      narration?: string
    }>
  }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/vouchers`, data))
  }

  async updateVoucher(id: string, data: {
    date?: string
    referenceNo?: string
    narration?: string
    entries?: Array<{
      accountHeadId: string
      entryType: "debit" | "credit"
      amount: number
      narration?: string
    }>
  }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/vouchers/${id}`, { action: "update", ...data }))
  }

  async deleteVoucher(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/vouchers/${id}`, { action: "delete" }))
  }

  async approveVoucher(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/vouchers/${id}/approve`, {}))
  }

  async cancelVoucher(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/vouchers/${id}/cancel`, {}))
  }

  async validateVoucher(entries: Array<{
    accountHeadId: string
    entryType: "debit" | "credit"
    amount: number
  }>): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/vouchers/validate`, { entries }))
  }

  // Financial Years
  async getFinancialYears(): Promise<ApiResponse<any[]>> {
    return this.handleRequest<any[]>(api.get(`${this.baseUrl}/financial-years`))
  }

  async createFinancialYear(data: {
    name: string
    startDate: string
    endDate: string
    isActive?: boolean
  }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/financial-years`, data))
  }

  async getFinancialYear(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/financial-years/${id}`))
  }

  async updateFinancialYear(id: string, data: {
    action?: string
    name?: string
    startDate?: string
    endDate?: string
    isActive?: boolean
    isLocked?: boolean
  }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/financial-years/${id}`, data))
  }

  // Financial Statements
  async getTrialBalance(params?: {
    fromDate?: string
    toDate?: string
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.fromDate) searchParams.append("fromDate", params.fromDate)
    if (params?.toDate) searchParams.append("toDate", params.toDate)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/financial-statements/trial-balance${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  async getProfitLoss(params?: {
    fromDate?: string
    toDate?: string
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.fromDate) searchParams.append("fromDate", params.fromDate)
    if (params?.toDate) searchParams.append("toDate", params.toDate)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/financial-statements/profit-loss${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  async getBalanceSheet(params?: {
    asOnDate?: string
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.asOnDate) searchParams.append("asOnDate", params.asOnDate)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/financial-statements/balance-sheet${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  // Tally Integration Methods
  async getTallyConnections(): Promise<ApiResponse<TallyConnection[]>> {
    return this.handleRequest<TallyConnection[]>(api.get(`${this.baseUrl}/tally/connections`))
  }

  async getTallyConnectionById(id: string): Promise<ApiResponse<TallyConnection>> {
    return this.handleRequest<TallyConnection>(api.get(`${this.baseUrl}/tally/connections/${id}`))
  }

  async createTallyConnection(data: CreateTallyConnectionRequest): Promise<ApiResponse<TallyConnection>> {
    return this.handleRequest<TallyConnection>(api.post(`${this.baseUrl}/tally/connections`, data))
  }

  async updateTallyConnection(id: string, data: UpdateTallyConnectionRequest): Promise<ApiResponse<TallyConnection>> {
    return this.handleRequest<TallyConnection>(api.post(`${this.baseUrl}/tally/connections/${id}`, { action: "update", ...data }))
  }

  async deleteTallyConnection(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/tally/connections/${id}`, { action: "delete" }))
  }

  async testTallyConnection(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/tally/connections/${id}`, { action: "test" }))
  }

  async getTallySyncHistory(params?: {
    page?: number
    limit?: number
    status?: string
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append("page", params.page.toString())
    if (params?.limit) searchParams.append("limit", params.limit.toString())
    if (params?.status && params.status !== "all") {
      searchParams.append("status", params.status)
    }

    const query = searchParams.toString()
    const url = `${this.baseUrl}/tally/sync${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  async createTallySync(data: CreateTallySyncRequest): Promise<ApiResponse<TallySync>> {
    return this.handleRequest<TallySync>(api.post(`${this.baseUrl}/tally/sync`, data))
  }

  async exportToTally(data: ExportTallyRequest): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/tally/export`, data))
  }

  async importFromTally(data: ImportTallyRequest): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/tally/import`, data))
  }

  // ============================================
  // Banking Methods
  // ============================================

  async getBankAccounts(params?: { isActive?: boolean; accountHeadId?: string }): Promise<ApiResponse<any[]>> {
    return this.handleRequest<any[]>(api.get(`${this.baseUrl}/bank-accounts`, { params }))
  }

  async createBankAccount(data: {
    accountName: string
    accountNumber: string
    bankName: string
    ifscCode?: string
    branch?: string
    accountHeadId: string
    openingBalance?: number
  }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/bank-accounts`, data))
  }

  async getBankAccount(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/bank-accounts/${id}`))
  }

  async updateBankAccount(id: string, data: any): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/bank-accounts/${id}`, { action: "update", ...data }))
  }

  async deleteBankAccount(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/bank-accounts/${id}`, { action: "delete" }))
  }

  async getBankTransactions(
    bankAccountId: string,
    params?: { fromDate?: string; toDate?: string; isReconciled?: boolean; type?: string }
  ): Promise<ApiResponse<any[]>> {
    const searchParams = new URLSearchParams()
    if (params?.fromDate) searchParams.append("fromDate", params.fromDate)
    if (params?.toDate) searchParams.append("toDate", params.toDate)
    if (params?.isReconciled !== undefined) searchParams.append("isReconciled", params.isReconciled.toString())
    if (params?.type) searchParams.append("type", params.type)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/bank-accounts/${bankAccountId}/transactions${query ? `?${query}` : ""}`
    return this.handleRequest<any[]>(api.get(url))
  }

  async createBankTransaction(
    bankAccountId: string,
    data: {
      transactionDate: string
      description: string
      amount: number
      type: "debit" | "credit"
      referenceNo?: string
      voucherId?: string
    }
  ): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/bank-accounts/${bankAccountId}/transactions`, {
      action: "create",
      ...data,
    }))
  }

  async importBankStatement(
    bankAccountId: string,
    transactions: any[]
  ): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/bank-accounts/${bankAccountId}/transactions`, {
      action: "import",
      transactions,
    }))
  }

  async createReconciliation(
    bankAccountId: string,
    data: {
      statementDate: string
      openingBalance: number
      closingBalance: number
      transactionIds?: string[]
    }
  ): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/bank-accounts/${bankAccountId}/reconcile`, data))
  }

  async getReconciliations(params?: {
    bankAccountId?: string
    status?: string
  }): Promise<ApiResponse<any[]>> {
    const searchParams = new URLSearchParams()
    if (params?.bankAccountId) searchParams.append("bankAccountId", params.bankAccountId)
    if (params?.status) searchParams.append("status", params.status)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/reconciliations${query ? `?${query}` : ""}`
    return this.handleRequest<any[]>(api.get(url))
  }

  async getReconciliation(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/reconciliations/${id}`))
  }

  async updateReconciliation(
    id: string,
    data: { status?: string; transactionIds?: string[] }
  ): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/reconciliations/${id}`, { action: "update", ...data }))
  }

  async deleteReconciliation(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/reconciliations/${id}`, { action: "delete" }))
  }

  // ============================================
  // Reports Methods
  // ============================================

  async getDayBook(params?: {
    fromDate?: string
    toDate?: string
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.fromDate) searchParams.append("fromDate", params.fromDate)
    if (params?.toDate) searchParams.append("toDate", params.toDate)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/reports/day-book${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  async getCashBook(params?: {
    fromDate?: string
    toDate?: string
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.fromDate) searchParams.append("fromDate", params.fromDate)
    if (params?.toDate) searchParams.append("toDate", params.toDate)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/reports/cash-book${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  async getBankBook(
    bankAccountId: string,
    params?: { fromDate?: string; toDate?: string }
  ): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    searchParams.append("bankAccountId", bankAccountId)
    if (params?.fromDate) searchParams.append("fromDate", params.fromDate)
    if (params?.toDate) searchParams.append("toDate", params.toDate)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/reports/bank-book?${query}`
    return this.handleRequest<any>(api.get(url))
  }

  async getOutstandingReport(params?: {
    type?: "debtors" | "creditors" | "all"
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.type) searchParams.append("type", params.type)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/reports/outstanding${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  async getAgeingReport(params?: {
    type?: "debtors" | "creditors"
    asOnDate?: string
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams()
    if (params?.type) searchParams.append("type", params.type)
    if (params?.asOnDate) searchParams.append("asOnDate", params.asOnDate)

    const query = searchParams.toString()
    const url = `${this.baseUrl}/reports/ageing${query ? `?${query}` : ""}`
    return this.handleRequest<any>(api.get(url))
  }

  // ============================================
  // Cost Centers Methods
  // ============================================

  async getCostCenters(params?: { isActive?: boolean }): Promise<ApiResponse<any[]>> {
    const searchParams = new URLSearchParams()
    if (params?.isActive !== undefined) searchParams.append("isActive", params.isActive.toString())

    const query = searchParams.toString()
    const url = `${this.baseUrl}/cost-centers${query ? `?${query}` : ""}`
    return this.handleRequest<any[]>(api.get(url))
  }

  async createCostCenter(data: { name: string; code?: string }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/cost-centers`, data))
  }

  async getCostCenter(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/cost-centers/${id}`))
  }

  async updateCostCenter(
    id: string,
    data: { name?: string; code?: string; isActive?: boolean }
  ): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/cost-centers/${id}`, { action: "update", ...data }))
  }

  async deleteCostCenter(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/cost-centers/${id}`, { action: "delete" }))
  }

  // ============================================
  // Statutory Compliance Methods
  // ============================================

  // Statutory Masters
  async getStatutoryMasters(params?: {
    masterType?: "gst_registration" | "gst_classification"
    isActive?: boolean
  }): Promise<ApiResponse<any[]>> {
    const searchParams = new URLSearchParams()
    if (params?.masterType) searchParams.append("masterType", params.masterType)
    if (params?.isActive !== undefined) searchParams.append("isActive", params.isActive.toString())

    const query = searchParams.toString()
    const url = `${this.baseUrl}/statutory/masters${query ? `?${query}` : ""}`
    return this.handleRequest<any[]>(api.get(url))
  }

  async getStatutoryMaster(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/statutory/masters/${id}`))
  }

  async createStatutoryMaster(data: {
    masterType: "gst_registration" | "gst_classification"
    name: string
    code?: string
    description?: string
    config?: any
  }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/statutory/masters`, data))
  }

  async updateStatutoryMaster(
    id: string,
    data: {
      masterType?: "gst_registration" | "gst_classification"
      name?: string
      code?: string
      description?: string
      isActive?: boolean
      config?: any
    }
  ): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/statutory/masters/${id}`, { action: "update", ...data }))
  }

  async deleteStatutoryMaster(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/statutory/masters/${id}`, { action: "delete" }))
  }

  // Company Statutory Details
  async getStatutoryDetails(): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/statutory/details`))
  }

  async saveStatutoryDetails(data: {
    panNumber?: string
    cinNumber?: string
    gstin?: string
    gstRegistrationDate?: string
    gstStatus?: "active" | "suspended" | "cancelled"
    gstJurisdiction?: string
    gstBusinessType?: "regular" | "composition" | "unregistered"
    gstTaxLiability?: "cgst_sgst" | "igst"
    additionalGstDetails?: any
  }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/statutory/details`, data))
  }

  // Payroll Voucher Types
  async getPayrollVoucherTypes(params?: { isActive?: boolean }): Promise<ApiResponse<any[]>> {
    const searchParams = new URLSearchParams()
    if (params?.isActive !== undefined) searchParams.append("isActive", params.isActive.toString())

    const query = searchParams.toString()
    const url = `${this.baseUrl}/payroll/voucher-types${query ? `?${query}` : ""}`
    return this.handleRequest<any[]>(api.get(url))
  }

  async getPayrollVoucherType(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/payroll/voucher-types/${id}`))
  }

  async createPayrollVoucherType(data: {
    name: string
    code?: string
    description?: string
    config?: any
  }): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/payroll/voucher-types`, data))
  }

  async updatePayrollVoucherType(
    id: string,
    data: {
      name?: string
      code?: string
      description?: string
      isActive?: boolean
      config?: any
    }
  ): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/payroll/voucher-types/${id}`, { action: "update", ...data }))
  }

  async deletePayrollVoucherType(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/payroll/voucher-types/${id}`, { action: "delete" }))
  }
}

// Tally Types
export interface TallyConnection {
  id: string
  companyId: string
  connectionType: "xml_export" | "xml_import" | "tally_gateway" | "odbc" | "local_file"
  connectionName: string
  host?: string
  port?: number
  database?: string
  username?: string
  filePath?: string
  config?: any
  isActive: boolean
  lastConnectedAt?: string
  createdAt: string
  updatedAt: string
}

export interface TallySync {
  id: string
  connectionId?: string
  companyId: string
  syncType: "master" | "voucher" | "ledger" | "inventory" | "reports" | "full"
  direction: "export" | "import" | "bidirectional"
  status: "pending" | "in_progress" | "completed" | "failed"
  recordsSynced: number
  totalRecords: number
  errorMessage?: string
  syncDate: string
  lastSyncDate?: string
  createdAt: string
  updatedAt: string
  connection?: {
    id: string
    connectionName: string
    connectionType: string
  }
}

export interface CreateTallyConnectionRequest {
  connectionType: "xml_export" | "xml_import" | "tally_gateway" | "odbc" | "local_file"
  connectionName: string
  host?: string
  port?: number
  database?: string
  username?: string
  password?: string
  filePath?: string
  config?: any
}

export interface UpdateTallyConnectionRequest extends Partial<CreateTallyConnectionRequest> {
  isActive?: boolean
}

export interface CreateTallySyncRequest {
  connectionId?: string
  syncType: "master" | "voucher" | "ledger" | "full"
  direction: "export" | "import" | "bidirectional"
  dateRange?: {
    from?: string
    to?: string
  }
}

export interface ExportTallyRequest {
  syncType: "master" | "voucher" | "full"
  dateRange?: {
    from?: string
    to?: string
  }
  connectionId?: string
}

export interface ImportTallyRequest {
  xmlData: string
  connectionId?: string
  syncType?: "master" | "voucher" | "full"
}

export const accountService = new AccountService()

