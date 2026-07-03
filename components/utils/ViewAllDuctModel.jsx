import React from "react";
import { Modal, Box, Typography, IconButton, Button } from "@mui/material";

import DuctsList from "./DuctsList";


const ViewAllDuctsModel = ({ open, handleClose, exportExcel, handleGeneratePdf, Cbunit, ducts, reportTemplateRef }) => {
  return (
    <Modal open={open} onClose={handleClose} aria-labelledby="view-ducts-modal">
      <Box
        sx={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "80%",
          maxHeight: "90vh",
          bgcolor: "background.paper",
          boxShadow: 24,
          p: 3,
          borderRadius: 2,
          overflowY: "auto",
        }}
      >
        {/* Modal Header */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h6">All Ducts List</Typography>
          <IconButton onClick={handleClose} aria-label="close">
            <i className="fa fa-close" />
          </IconButton>
        </Box>

        {/* Action Buttons */}
        <Box display="flex" gap={1} mb={2}>
          <Button variant="contained" color="primary" startIcon={<i className="fa fa-file-excel" />} onClick={exportExcel}>
            Export Excel
          </Button>
          <Button variant="contained" color="secondary" startIcon={<i className="fa fa-print" />} onClick={handleGeneratePdf}>
            Print Preview
          </Button>
        </Box>

        {/* Modal Body */}
        <Box ref={reportTemplateRef}>
          <DuctsList unitType={Cbunit} ducts={ducts} />
        </Box>
      </Box>
    </Modal>
  );
};

export default ViewAllDuctsModel;
