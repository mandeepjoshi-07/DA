# Tally Gateway Configuration Guide

## Problem: Configuration Prompt Error

If you're seeing this error:
```
Tally Gateway returned a configuration prompt for masters export
```

This means Tally Gateway needs to be configured in TallyPrime before it can export data.

## Solution: Configure Tally Gateway

### Step 1: Open TallyPrime
1. Launch TallyPrime on your system
2. Ensure TallyPrime is running and a company is loaded

### Step 2: Configure Data Synchronization
1. In TallyPrime, go to **Exchange** menu
2. Select **Data Synchronization**
3. The Data Synchronization Configuration screen will appear

### Step 3: Set Configuration Parameters

Configure the following settings:

| **Configuration**    | **Value**                     | **Description**                                    |
| -------------------- | ----------------------------- | ------------------------------------------------- |
| TallyPrime acting as | **Server** or **Both**        | Must be set to "Server" or "Both" (not "Client" or "None") |
| Enable ODBC          | Yes/No                        | Optional - only if using ODBC connection          |
| Port                 | **9000** (or your port)       | Default is 9000, must match your connection settings |

### Step 4: Verify Company is Loaded
1. Go to **Company** menu
2. Select **Select Company**
3. Choose and load your company
4. Ensure the company is active and loaded

### Step 5: Test Connection
1. In your application, go to Tally Connections
2. Click "Test Connection" for your Tally Gateway connection
3. If successful, you should see "Connection successful"

## Common Issues and Solutions

### Issue 1: "Configuration Prompt" Error / "File Format" Prompt / Import Configuration Prompt
**Cause:** Tally Gateway is not configured as Server or Import/Export Format settings are not configured
**Symptoms:**
- Error message: "Tally Gateway returned a configuration prompt"
- Response contains: `<IMPORTFORMAT></IMPORTFORMAT>`, `<IMPORTPATH>`, `<IMPORTFILE>`
- Tally asks for import configuration even during export requests

**Solution:** 
1. Go to Exchange > Data Synchronization in TallyPrime
2. Set "TallyPrime acting as" to "Server" or "Both"
3. **IMPORTANT:** Look for these settings:
   - "Import Format" or "File Format" - Set to "XML" or leave as default
   - "Export Format" - Set to "XML" or "$$SysName:XML"
   - Import/Export paths (if available)
4. Save all configuration settings
5. **CRITICAL:** Ensure a company is loaded in TallyPrime (Company > Select Company)
6. Restart TallyPrime completely
7. Try the sync again

**Note:** If Tally asks for import configuration during export, it usually means:
- Tally Gateway default settings are not configured
- A company is not loaded in TallyPrime
- Tally Gateway needs to be reconfigured

### Issue 2: "Connection Timeout"
**Cause:** TallyPrime is not running or port is incorrect
**Solution:**
- Ensure TallyPrime is running
- Check the port number matches (default: 9000)
- Verify firewall is not blocking the port

### Issue 3: "No Company Loaded"
**Cause:** No company is selected in TallyPrime
**Solution:**
- Go to Company > Select Company
- Load a company in TallyPrime
- Ensure the company is active

### Issue 4: "Invalid Response Format"
**Cause:** Tally Gateway is not responding correctly
**Solution:**
- Restart TallyPrime
- Check Tally Gateway configuration again
- Verify port is not being used by another application

## Configuration Checklist

Before attempting to sync data, ensure:

- [ ] TallyPrime is running
- [ ] A company is loaded in TallyPrime
- [ ] Data Synchronization is configured
- [ ] "TallyPrime acting as" is set to "Server" or "Both"
- [ ] Port number matches your connection settings (default: 9000)
- [ ] Firewall allows connections on the configured port
- [ ] Test Connection succeeds in your application

## Testing the Configuration

### Method 1: Using Test Connection
1. In your application, go to Tally Connections
2. Click "Test Connection"
3. Should return "Connection successful"

### Method 2: Manual HTTP Test
You can test Tally Gateway manually using a tool like Postman or curl:

```bash
curl -X POST http://localhost:9000 \
  -H "Content-Type: text/xml" \
  -d '<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>'
```

**Expected Response:** Should return XML data with `<TALLYMESSAGE>` containing groups and ledgers.

**If you get a configuration prompt:** Tally Gateway is not properly configured.

## Troubleshooting

### Enable Debug Logging
Check your application logs for detailed error messages:
- Look for `[Sync API]` logs
- Check response previews
- Review error messages for specific guidance

### Verify Tally Gateway Status
1. In TallyPrime, go to Exchange > Data Synchronization
2. Check the status indicators
3. Ensure "Server" mode is active

### Port Conflicts
If port 9000 is already in use:
1. Change the port in TallyPrime (Exchange > Data Synchronization)
2. Update your connection settings to match the new port
3. Test the connection again

## Additional Resources

- [Tally Integration Documentation](https://help.tallysolutions.com/integration-with-tallyprime/)
- [Tally Gateway Setup Guide](https://help.tallysolutions.com/)

## Support

If you continue to experience issues after following this guide:
1. Check application logs for detailed error messages
2. Verify TallyPrime version compatibility
3. Ensure TallyPrime is updated to the latest version
4. Contact support with:
   - Error message from logs
   - TallyPrime version
   - Configuration screenshot

