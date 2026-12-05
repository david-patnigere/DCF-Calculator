import React, { useState, useEffect } from "react";
import Button from "@mui/material/Button";
import "./DcfCalculatorView.css";
import {
  Alert,
  AlertTitle,
  CircularProgress,
  IconButton,
  styled,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CompanyForm from "./CompanyForm";
import DcfInputs from "./DcfInputs";
import CashTable from "./CashTable";
import { generateFutureCashFlows } from "./Helpers";
import DataPresentation from "./DataPresentation";
import HistoricalData from "./HistoricalData";

const StyledButton = styled(Button)({
  margin: "0 10px",
});

type CompanyDataType = {
  financialMetric: any[];
  id: number;
  isDataComplete: boolean;
  isin: string;
  name: string;
  tickerNSE: string;
};

const FcfCalculatorView = () => {
  const [companyName, setCompanyName] = useState("");
  const [isValidCompany, setIsValidCompany] = useState<boolean>(false);
  const [companyData, setCompanyData] = useState<CompanyDataType | null>(null);
  const [companyList, setCompanyList] = useState<string[]>([]); // State to hold the list of companies
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [financialDataResults, setFinancialDataResults] = useState<any>(null);
  const [isReportsFetched, setIsReportsFetched] = useState<number>(0);
  const [amountUnits, setAmountUnits] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [growthRate, setGrowthRate] = useState<number | null>(5);
  const [terminalGrowthRate, setTerminalGrowthRate] = useState<number | null>(
    5,
  );
  const [discountRate, setDiscountRate] = useState<number | null>(7);
  const [futureFCF, setFutureFCF] = useState<any>(null);
  const avgFcf =
    financialDataResults?.reduce(
      (sum: number, entry: any) => sum + entry.freeCashFlow,
      0,
    ) / financialDataResults?.length || 0;

  const updateCompanyTicker = (value: string) => {
    setCompanyName(value);
  };
  const currentYear = new Date().getFullYear() - 1;

  const fetchCompanyList = async () => {
    try {
      const response = await fetch("http://localhost:7100/api/v1/in/companies");
      const body = await response.json();
      console.log("Received List of Companies. Count is: ", body.length);
      setCompanyList(body);
    } catch (error) {
      console.error("Error fetching company list: ", error);
    }
  };

  const handleVerify = async () => {
    setLoading(true);
    setFutureFCF(null);
    setIsReportsFetched(0);
    try {
      const response = await fetch(
        "http://localhost:7100/api/v1/in/companies/" +
          encodeURIComponent(companyName),
      );
      const body = await response.json();
      console.log("Verify Company Response: ", body);
      setCompanyData(body);
      setIsValidCompany(true);
      setErrorMessage(null);
      setFinancialDataResults(null);
    } catch (error) {
      setErrorMessage(error.message);
    }
    setLoading(false);
  };

  //this function will call the backend to trigger the downlaod of the annual reports for the verified company
  const fetchAnnualReports = async () => {
    // Send the verified company ticker to the backend fetch the annual reports
    try {
      setLoading(true);
      setFutureFCF(null);
      setIsReportsFetched(0);
      const response = await fetch(
        "http://localhost:7100/api/v1/in/reports/" +
          encodeURIComponent(companyData?.tickerNSE || ""),
      );

      const body = await response.json();

      if (
        !response.ok ||
        body?.status === "INCOMPLETE" ||
        body?.status === "FAILED"
      ) {
        setErrorMessage(body?.message || "Please try again.");
        setLoading(false);
        return;
      }

      const reportsFetched =
        typeof body === "number"
          ? body
          : (body?.data?.availableEntries ?? body?.availableEntries ?? 0);
      setIsReportsFetched(reportsFetched);
      setErrorMessage(null);
      setLoading(false);
    } catch (error) {
      setErrorMessage(
        "The call to fetch annual reports did not succeed. " + error.message,
      );
      setLoading(false);
    }
  };

  const handleGenerateFutureCashFlows = () => {
    let generated;
    try {
      generated = generateFutureCashFlows(
        financialDataResults,
        growthRate,
        discountRate,
        currentYear,
      );

      setFutureFCF(generated);
    } catch (error) {
      setErrorMessage("Failed to generate future cash flows: " + error.message);
    }
  };

  const formatCurrency = (
    value: number | string | null | undefined,
    currency?: string,
    units?: number | string | null | undefined,
  ) => {
    if (value === null || value === undefined || value === "") return "-";
    const num = Number(value);
    if (units && units !== 1 && units !== "") {
      let unitValue = "";
      switch (units) {
        case "1000":
          unitValue = "(thousands)";
          break;
        case "1000000":
          unitValue = "(millions)";
          break;
        case 1000000000:
          unitValue = "(billions)";
          break;
      }
      return `${formatCurrency(num, currency)} ${
        unitValue ? unitValue : `x${units}`
      }`;
    }
    if (isNaN(num)) return String(value);

    // If a 3-letter ISO currency code is provided, use Intl for proper formatting
    if (currency && /^[A-Z]{3}$/.test(currency)) {
      try {
        return new Intl.NumberFormat(undefined, {
          style: "currency",
          currency,
        }).format(num);
      } catch (e) {
        // fall through to manual formatting
      }
    }

    const sign = num < 0 ? "-" : "";
    const abs = Math.abs(num);
    const formatted = abs.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${sign}${currency ?? ""}${formatted}`;
  };

  const formState = {
    avgFcf,
    growthRate,
    discountRate,
    terminalGrowthRate,
    currency: financialDataResults ? financialDataResults[0]?.currency : "INR",
    handleGenerateFutureCashFlows,
    isValidCompany,
  };
  const formUpdateHandlers = {
    setGrowthRate,
    setDiscountRate,
    setTerminalGrowthRate,
    formatCurrency,
  };

  useEffect(() => {
    fetchCompanyList();
  }, []);

  return (
    <div className="fcf-calculator-view">
      <CompanyForm
        companyName={companyName}
        updateCompanyTicker={updateCompanyTicker}
        handleVerify={handleVerify}
        companyData={companyData}
        companyList={companyList} // Pass the companyList state to CompanyForm
        isValidCompany={isValidCompany}
        isReportsFetched={isReportsFetched}
        fetchAnnualReports={fetchAnnualReports}
      />

      {loading && <CircularProgress />}
      {errorMessage && (
        <Alert
          severity="error"
          variant="outlined"
          sx={{
            width: "min(60%, 680px)",
            mb: 2,
            textAlign: "left",
            backgroundColor: "rgba(211, 47, 47, 0.04)",
          }}
          action={
            <IconButton
              aria-label="dismiss error"
              size="small"
              color="inherit"
              onClick={() => setErrorMessage(null)}
            >
              <CloseIcon fontSize="inherit" />
            </IconButton>
          }
        >
          <AlertTitle>Annual reports could not be fetched</AlertTitle>
          {errorMessage}
        </Alert>
      )}

      <HistoricalData
        financialDataResults={financialDataResults}
        amountUnits={amountUnits}
        avgFcf={avgFcf}
        formatCurrency={formatCurrency}
      />
      {financialDataResults && (
        <DcfInputs
          formState={formState}
          formUpdateHandlers={formUpdateHandlers}
        />
      )}
      {futureFCF && (
        <DataPresentation
          cashFlowData={futureFCF}
          amountUnits={amountUnits}
          financialDataResults={financialDataResults}
          terminalGrowthRate={terminalGrowthRate}
          discountRate={discountRate}
          formatCurrency={formatCurrency}
        />
      )}
    </div>
  );
};

export default FcfCalculatorView;
